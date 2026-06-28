// lib/db/transactions/getTransactionById.ts
import { Transaction } from "@/types/transaction";
import { useQuery } from "@tanstack/react-query";
import { executeQuery } from "../executeQuery";

export interface TransactionDetail extends Transaction {
  merchant_name?: string | null;
  merchant_logo?: string | null;
  receipt_image?: string | null;
  category_name?: string | null;
  // New receipt fields
  receipt_id?: string | null;
  receipt_subtotal?: number | null;
  receipt_tax?: number | null;
  receipt_items_count?: number | null;
}

export async function getTransactionById(
  id: string,
): Promise<TransactionDetail | null> {
  const sql = `
    SELECT 
      t.*,
      m.name AS merchant_name,
      m.merchant_logo,
      r.image_path AS receipt_image,
      r.id AS receipt_id,
      r.subtotal_amount AS receipt_subtotal,
      r.tax_amount AS receipt_tax,
      r.items_count AS receipt_items_count,
      c.name AS category_name
    FROM transactions t
    LEFT JOIN receipts r ON r.transaction_id = t.id
    LEFT JOIN merchants m ON r.merchant_id = m.id
    LEFT JOIN categories c ON t.category_id = c.id
    WHERE t.id = ?
  `;

  const rows = await executeQuery(sql, [id]);
  if (!rows || rows.length === 0) return null;

  const row = rows[0];
  return {
    id: row.id,
    user_id: row.user_id,
    type: row.type,
    date: row.date,
    amount: row.amount,
    currency: row.currency,
    payment_type: row.payment_type,
    category_id: row.category_id,
    notes: row.notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
    merchant_name: row.merchant_name,
    merchant_logo: row.merchant_logo,
    receipt_image: row.receipt_image,
    category_name: row.category_name,
    receipt_id: row.receipt_id,
    receipt_subtotal: row.receipt_subtotal,
    receipt_tax: row.receipt_tax,
    receipt_items_count: row.receipt_items_count,
  };
}

export const TRANSACTION_QUERY_KEY = (id: string) => ["transaction", id];

export function useTransactionById(id: string) {
  return useQuery<TransactionDetail | null>({
    queryKey: TRANSACTION_QUERY_KEY(id),
    queryFn: () => getTransactionById(id),
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: !!id,
  });
}
