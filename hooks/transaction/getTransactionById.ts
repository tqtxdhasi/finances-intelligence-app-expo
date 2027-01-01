// hooks/transaction/getTransactionById.ts
import { Transaction } from "@/types/transaction";
import { useQuery } from "@tanstack/react-query";
import { executeQuery } from "../executeQuery";

export interface ReceiptItemDetail {
  id: string;
  raw_name: string;
  product_name?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  unit_of_measure?: string | null;
  discount_amount?: number | null;
  category_id?: string | null;
  product_id?: string | null;
}

export interface TransactionDetail extends Transaction {
  merchant_name?: string | null;
  merchant_logo?: string | null;
  receipt_image?: string | null;
  category_name?: string | null;
  receipt_id?: string | null;
  receipt_subtotal?: number | null;
  receipt_tax?: number | null;
  receipt_items_count?: number | null;
  // ✅ New: receipt items
  receipt_items?: ReceiptItemDetail[];
}

export async function getTransactionById(
  id: string,
): Promise<TransactionDetail | null> {
  // 1. Fetch transaction + receipt summary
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

  // 2. Fetch receipt items (if receipt exists)
  let receiptItems: ReceiptItemDetail[] = [];
  if (row.receipt_id) {
    const itemsSql = `
      SELECT 
        id,
        raw_name,
        (SELECT name FROM products WHERE products.id = receipt_items.product_id) AS product_name,
        quantity,
        unit_price,
        total_price,
        unit_of_measure,
        discount_amount,
        category_id,
        product_id
      FROM receipt_items
      WHERE receipt_id = ?
      ORDER BY created_at ASC
    `;
    const items = await executeQuery(itemsSql, [row.receipt_id]);
    receiptItems = items.map((item: any) => ({
      id: item.id,
      raw_name: item.raw_name,
      product_name: item.product_name,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total_price: item.total_price,
      unit_of_measure: item.unit_of_measure,
      discount_amount: item.discount_amount,
      category_id: item.category_id,
      product_id: item.product_id,
    }));
  }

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
    receipt_items: receiptItems,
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
