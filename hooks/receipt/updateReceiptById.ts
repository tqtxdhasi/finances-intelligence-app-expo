// services/updateReceiptById.ts
import { Receipt, UpdateReceiptDTO } from "@/types/receipt";
import { executeBatch } from "../executeQuery";
import { getReceiptById } from "./getReceiptById";

export const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};
export const updateReceiptById = async (
  id: string,
  data: UpdateReceiptDTO,
): Promise<Receipt> => {
  // 1. Fetch the existing receipt to get its transaction_id
  const existing = await getReceiptById(id);
  if (!existing) {
    throw new Error(`Receipt with id ${id} not found`);
  }
  const transactionId = (existing as any).transaction_id; // ensure receipt has transaction_id

  const batch: Parameters<typeof executeBatch>[0] = [];
  // 2. Update the transaction (if any transaction fields provided)
  const transactionUpdates: string[] = [];
  const transactionValues: any[] = [];

  const txFields = ["date", "totalAmount", "currency", "paymentType"] as const;
  for (const field of txFields) {
    if (data[field] !== undefined) {
      const dbField = field === "totalAmount" ? "amount" : field === "paymentType" ? "payment_type" : field;
      transactionUpdates.push(`${dbField} = ?`);
      transactionValues.push(data[field]);
    }
  }

  if (transactionUpdates.length > 0) {
    const updateTxQuery = `
      UPDATE transactions
      SET ${transactionUpdates.join(", ")}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;
    batch.push({ sql: updateTxQuery, params: [...transactionValues, transactionId] });
  }

  // 3. Update the receipt (if any receipt fields provided)
  const receiptUpdates: string[] = [];
  const receiptValues: any[] = [];

  const rcptFields = [
    "merchantId",
    "locationId",
    "subtotalAmount",
    "taxAmount",
    "itemsCount",
    "imagePath",
  ] as const;
  for (const field of rcptFields) {
    if (data[field] !== undefined) {
      const dbField =
        field === "merchantId"
          ? "merchant_id"
          : field === "locationId"
            ? "location_id"
            : field === "subtotalAmount"
              ? "subtotal_amount"
              : field === "taxAmount"
                ? "tax_amount"
                : field === "itemsCount"
                  ? "items_count"
                  : "image_path";
      receiptUpdates.push(`${dbField} = ?`);
      receiptValues.push(data[field]);
    }
  }

  if (receiptUpdates.length > 0) {
    const updateReceiptQuery = `
      UPDATE receipts
      SET ${receiptUpdates.join(", ")}, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;
    batch.push({ sql: updateReceiptQuery, params: [...receiptValues, id] });
  }

  if (data.items) {
    const items = data.items.map((item) => ({
      ...item,
      id: item.id || generateId(),
      productName: item.productName ?? item.rawName,
    }));
    batch.push({ operation: "receiptLines", receiptId: id, transactionId, items, replace: true });
  }
  if (batch.length) await executeBatch(batch);

  // 5. Return the updated receipt
  return getReceiptById(id) as Promise<Receipt>;
};
