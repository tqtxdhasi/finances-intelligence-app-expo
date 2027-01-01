import type { FormReceiptItem, ReceiptInput } from "@/types/receipt";
import { lineGrosze } from "@/vendor/receiptlab";
import { executeBatch, executeQuery } from "../executeQuery";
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
      productName: item.name.trim(),
      productId: item.productId,
      rejectedProduct: item.rejectedProduct,
      rawName: item.code?.trim() || "",
      quantity: Number(item.quantity.replace(",", ".")),
      unitPrice: Number(item.price.replace(",", ".")) /
        (item.priceIsTotal ? Number(item.quantity.replace(",", ".")) : 1),
      totalPrice: cents / 100,
      discountAmount: Number(item.discount?.replace(",", ".") || "0"),
      unitOfMeasure: item.unit,
    };
  });
}

// The parent insert, receipt, products and items share one SQLite transaction.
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
  const lines = data.items.map((item) => ({
    ...item, id: generateId(), productName: item.productName || item.rawName,
  }));
  return async (
    transactionId: string,
    parent?: { sql: string; params: unknown[] },
  ) => {
    if (!transactionId) throw Error("Transaction ID is required.");
    await executeBatch([
      ...(parent ? [parent] : []),
      { sql: `INSERT INTO receipts (
      id,transaction_id,merchant_id,location_id,subtotal_amount,tax_amount,items_count,image_path,created_at,updated_at
    ) SELECT ?,id,?,?,?,?,?,?,?,? FROM transactions
      WHERE id=? AND type='expense' AND ROUND(amount*100)=ROUND(?*100)
      ON CONFLICT(id) DO NOTHING`,
      params: [
        receiptId,
        data.merchantId,
        data.locationId ?? null,
        data.subtotalAmount ?? null,
        data.taxAmount ?? 0,
        data.items.length,
        data.imagePath ?? null,
        now,
        now,
        transactionId,
        data.subtotalAmount,
      ] },
      { operation: "receiptLines", receiptId, transactionId, categoryId, items: lines },
    ]);
  };
}
