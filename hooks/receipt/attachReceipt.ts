import type { FormReceiptItem, ReceiptInput } from "@/types/receipt";
import { lineGrosze } from "@/vendor/receiptlab";
import { executeQuery } from "../executeQuery";
import {
  generateId,
  getOrCreateDefaultCategory,
} from "../transaction/createTransaction";

export function receiptLines(items: FormReceiptItem[]): ReceiptInput["items"] {
  return items.map((item) => {
    const cents = lineGrosze(item);
    if (cents === null || !item.name.trim() || !item.unit.trim())
      throw Error("Check each receipt item.");
    return {
      rawName: item.name.trim(),
      quantity: Number(item.quantity.replace(",", ".")),
      unitPrice: Number(item.price.replace(",", ".")),
      totalPrice: cents / 100,
      discountAmount: Number(item.discount?.replace(",", ".") || "0"),
      unitOfMeasure: item.unit,
    };
  });
}

// Prepare once, before writing the parent. Retry only the child writes with the same IDs.
export async function prepareReceiptAttachment(data: ReceiptInput) {
  if (!data.merchantId || !data.items.length)
    throw Error("Select a merchant and add receipt items.");
  const merchant = await executeQuery("SELECT id FROM merchants WHERE id = ?", [
    data.merchantId,
  ]);
  if (!merchant.length) throw Error("Please reselect the merchant.");
  if (data.locationId) {
    const locations = await executeQuery(
      "SELECT location_id FROM merchant_locations WHERE merchant_id = ? AND location_id = ?",
      [data.merchantId, data.locationId],
    );
    if (!locations.length)
      throw Error("Please reselect this merchant's location.");
  }
  const categoryId = await getOrCreateDefaultCategory();
  const receiptId = generateId();
  const now = new Date().toISOString();
  const lines = JSON.stringify(
    data.items.map((item) => ({ ...item, id: generateId() })),
  );
  return async (transactionId: string) => {
    if (!transactionId) throw Error("Transaction ID is required.");
    await executeQuery(
      `INSERT INTO receipts (
      id,transaction_id,merchant_id,location_id,subtotal_amount,tax_amount,items_count,image_path,created_at,updated_at
    ) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`,
      [
        receiptId,
        transactionId,
        data.merchantId,
        data.locationId ?? null,
        data.subtotalAmount ?? null,
        data.taxAmount ?? 0,
        data.items.length,
        data.imagePath ?? null,
        now,
        now,
      ],
    );
    // One bound JSON array keeps long grocery receipts within the query parameter limit.
    await executeQuery(
      `INSERT INTO receipt_items (
      id,receipt_id,category_id,raw_name,quantity,unit_price,total_price,unit_of_measure,discount_amount
    ) SELECT json_extract(value,'$.id'), ?, ?, json_extract(value,'$.rawName'),
      json_extract(value,'$.quantity'),json_extract(value,'$.unitPrice'),json_extract(value,'$.totalPrice'),
      json_extract(value,'$.unitOfMeasure'),json_extract(value,'$.discountAmount')
      FROM json_each(?) WHERE true ON CONFLICT(id) DO NOTHING`,
      [receiptId, categoryId, lines],
    );
    const [saved] = await executeQuery(
      `SELECT count(*) AS n FROM receipt_items i JOIN receipts r ON r.id=i.receipt_id
      WHERE r.id=? AND r.transaction_id=?`,
      [receiptId, transactionId],
    );
    if (Number(saved?.n) !== data.items.length)
      throw Error("Could not verify the attached receipt.");
  };
}
