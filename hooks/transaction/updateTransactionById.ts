// services/updateTransactionById.ts
import { Transaction, UpdateTransactionDTO } from "@/types/transaction";
import { executeQuery } from "../executeQuery";
import { getTransactionById } from "./getTransactionById";

/**
 * Update an existing transaction's scalar fields.
 *
 * Note: `receipt_id` is not directly updatable via this DTO.
 * If the transaction type is changed to non‑expense while a receipt is
 * linked, the receipt reference will be automatically cleared to satisfy
 * the database CHECK constraint.
 *
 * @param id - The UUID of the transaction
 * @param data - The fields to update (all optional)
 * @returns The updated transaction with merchant info populated
 * @throws If the update violates constraints or the transaction doesn't exist
 */
export const updateTransactionById = async (
  id: string,
  data: UpdateTransactionDTO,
): Promise<Transaction> => {
  // 1. Fetch current transaction to know its receipt_id
  const current = await getTransactionById(id);
  if (!current) {
    throw new Error(`Transaction with id ${id} not found`);
  }

  // 2. Define mapping from DTO (camelCase) to DB columns (snake_case)
  const fieldMap: Record<keyof UpdateTransactionDTO, string> = {
    type: "type",
    date: "date",
    amount: "amount",
    currency: "currency",
    paymentType: "payment_type",
    categoryId: "category_id",
    notes: "notes",
  };

  // 3. Build dynamic SET clause from defined fields
  const updates: string[] = [];
  const values: any[] = [];

  for (const [dtoKey, dbColumn] of Object.entries(fieldMap) as [
    keyof UpdateTransactionDTO,
    string,
  ][]) {
    const value = data[dtoKey];
    if (value !== undefined) {
      updates.push(`${dbColumn} = ?`);
      values.push(value);
    }
  }

  // 4. Handle type change constraint: if new type is not 'expense' and
  //    a receipt is linked, we must clear receipt_id to avoid violation.
  let clearReceipt = false;
  if (
    data.type !== undefined &&
    data.type !== "expense" &&
    current.receipt_id
  ) {
    clearReceipt = true;
    updates.push("receipt_id = ?");
    values.push(null);
  }

  // 5. If no updates, return the current transaction as-is
  if (updates.length === 0) {
    return current;
  }

  // 6. Execute UPDATE
  const updateQuery = `
    UPDATE transactions
    SET ${updates.join(", ")}, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;
  values.push(id);

  await executeQuery(updateQuery, values);

  // 7. Fetch and return the updated transaction (with merchant info)
  const updated = await getTransactionById(id);
  if (!updated) {
    throw new Error(`Failed to retrieve updated transaction ${id}`);
  }
  return updated;
};
