// lib/db/receipt/getReceiptById.ts
import { executeQuery } from "../executeQuery";

export const getReceiptById = async (id: string): Promise<any | null> => {
  const query = `
    SELECT 
      r.*,
      t.date,
      t.amount AS total_amount,
      t.currency,
      t.payment_type,
      m.name AS merchant_name
    FROM receipts r
    LEFT JOIN transactions t ON r.transaction_id = t.id
    LEFT JOIN merchants m ON r.merchant_id = m.id
    WHERE r.id = ?
  `;

  const rows = await executeQuery(query, [id]);
  if (!rows || rows.length === 0) return null;

  const receipt = rows[0];

  // Get receipt items
  const itemsQuery = `
    SELECT i.*, p.name AS product_name FROM receipt_items i
    LEFT JOIN products p ON p.id=i.product_id
    WHERE i.receipt_id = ?
    ORDER BY i.created_at ASC, i.rowid
  `;
  const items = await executeQuery(itemsQuery, [id]);
  receipt.items = items || [];

  return receipt;
};
