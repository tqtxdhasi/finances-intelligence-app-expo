// services/updateReceiptById.ts
import { Receipt, UpdateReceiptDTO } from "@/types/receipt";
import { executeQuery } from "../executeQuery";
import { getReceiptById } from "./getReceiptById";

// Define item types for clarity
type UpdateItem = {
  id: string;
  rawName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  discountAmount?: number;
  unitOfMeasure?: string | null;
};

type CreateItem = {
  rawName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  discountAmount?: number;
  unitOfMeasure?: string | null;
};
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

  // 2. Update the transaction (if any transaction fields provided)
  const transactionUpdates: string[] = [];
  const transactionValues: any[] = [];

  const txFields = ["date", "totalAmount", "currency", "paymentType"] as const;
  for (const field of txFields) {
    if (data[field] !== undefined) {
      const dbField = field === "totalAmount" ? "amount" : field;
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
    await executeQuery(updateTxQuery, [...transactionValues, transactionId]);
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
    await executeQuery(updateReceiptQuery, [...receiptValues, id]);
  }

  // 4. Update items if provided (full replacement)
  if (data.items !== undefined) {
    // Fetch current items from DB
    const currentItems = await executeQuery(
      "SELECT id FROM receipt_items WHERE receipt_id = ?",
      [id],
    );
    const currentIds = new Set<string>(
      currentItems.map((item: any) => item.id),
    );

    const newItems = data.items;

    // Separate new items into create, update, delete
    const toDelete: string[] = [];
    const toUpdate: UpdateItem[] = [];
    const toCreate: CreateItem[] = [];

    // Build a map of new items by id (if they have one)
    const newItemsMap = new Map<string, CreateItem>();
    for (const item of newItems) {
      if (item.id) {
        // item has an id, store it for later update/delete decision
        newItemsMap.set(item.id, {
          rawName: item.rawName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          discountAmount: item.discountAmount,
          unitOfMeasure: item.unitOfMeasure,
        });
      } else {
        // no id → new item
        toCreate.push({
          rawName: item.rawName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          discountAmount: item.discountAmount,
          unitOfMeasure: item.unitOfMeasure,
        });
      }
    }

    // Determine which existing items are missing (to delete)
    for (const currentId of currentIds) {
      if (!newItemsMap.has(currentId)) {
        toDelete.push(currentId);
      }
    }

    // Items with id that exist in both sets need to be updated
    for (const [itemId, itemData] of newItemsMap.entries()) {
      if (currentIds.has(itemId)) {
        toUpdate.push({
          id: itemId,
          ...itemData,
        });
      } else {
        // id provided but not found – treat as new (generate new id)
        toCreate.push({
          rawName: itemData.rawName,
          quantity: itemData.quantity,
          unitPrice: itemData.unitPrice,
          totalPrice: itemData.totalPrice,
          discountAmount: itemData.discountAmount,
          unitOfMeasure: itemData.unitOfMeasure,
        });
      }
    }

    // 4a. Execute deletes
    if (toDelete.length > 0) {
      const deleteQuery = `
        DELETE FROM receipt_items
        WHERE receipt_id = ? AND id IN (${toDelete.map(() => "?").join(",")})
      `;
      await executeQuery(deleteQuery, [id, ...toDelete]);
    }

    // 4b. Execute updates
    const now = new Date().toISOString();
    for (const item of toUpdate) {
      const updateItemQuery = `
        UPDATE receipt_items
        SET raw_name = ?,
            quantity = ?,
            unit_price = ?,
            total_price = ?,
            unit_of_measure = ?,
            discount_amount = ?,
            updated_at = ?
        WHERE id = ? AND receipt_id = ?
      `;
      await executeQuery(updateItemQuery, [
        item.rawName,
        item.quantity,
        item.unitPrice,
        item.totalPrice,
        item.unitOfMeasure ?? null,
        item.discountAmount ?? 0,
        now,
        item.id, // now guaranteed to be a string
        id, // string
      ]);
    }

    // 4c. Execute inserts
    if (toCreate.length > 0) {
      const insertValues: any[] = [];
      const placeholders: string[] = [];

      for (const item of toCreate) {
        const itemId = generateId();
        insertValues.push(
          itemId,
          id,
          null, // product_id
          null, // category_id (will be set later or via default)
          item.rawName,
          item.quantity,
          item.unitPrice,
          item.totalPrice,
          item.unitOfMeasure ?? null,
          null, // normalized_quantity
          null, // normalized_unit
          item.discountAmount ?? 0,
          now,
        );
        placeholders.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
      }

      const insertQuery = `
        INSERT INTO receipt_items
        (id, receipt_id, product_id, category_id, raw_name, quantity,
         unit_price, total_price, unit_of_measure, normalized_quantity,
         normalized_unit, discount_amount, created_at)
        VALUES ${placeholders.join(", ")}
      `;
      await executeQuery(insertQuery, insertValues);
    }

    // Optionally, update items_count on receipt if not explicitly set
    if (data.itemsCount === undefined) {
      const countResult = await executeQuery(
        "SELECT COUNT(*) as cnt FROM receipt_items WHERE receipt_id = ?",
        [id],
      );
      const newCount = Number(countResult[0]?.cnt) || 0;
      await executeQuery("UPDATE receipts SET items_count = ? WHERE id = ?", [
        newCount,
        id,
      ]);
    }
  }

  // 5. Return the updated receipt
  return getReceiptById(id) as Promise<Receipt>;
};
