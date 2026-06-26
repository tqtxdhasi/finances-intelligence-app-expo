// hooks/transaction/getAllTransactions.ts
import { Transaction, TransactionsListResponse } from "@/types/transaction";
import { executeQuery } from "../executeQuery";

export interface TransactionQueryParams {
  page?: number;
  limit?: number;
  sortBy?: "date" | "amount" | "type" | "merchant";
  sortOrder?: "ASC" | "DESC";
}

export const getAllTransactions = async (
  params: TransactionQueryParams = {},
): Promise<TransactionsListResponse> => {
  const { page = 1, limit = 20, sortBy = "date", sortOrder = "DESC" } = params;

  const offset = (page - 1) * limit;

  // 1. Get total count of all transactions
  const countQuery = `SELECT COUNT(*) as total FROM transactions`;
  const countResult = await executeQuery(countQuery);
  const total = countResult[0]?.total || 0;

  // 2. Validate and map sorting parameters to prevent SQL injection
  const allowedSortFields = ["date", "amount", "type", "merchant"];
  const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : "date";
  const safeSortOrder = sortOrder.toUpperCase() === "ASC" ? "ASC" : "DESC";

  let orderColumn: string;
  switch (safeSortBy) {
    case "merchant":
      orderColumn = "m.name"; // Order by actual merchant name column
      break;
    case "type":
      orderColumn = "t.type";
      break;
    case "amount":
      orderColumn = "t.amount";
      break;
    default:
      orderColumn = "t.date";
  }

  // 3. Fetch paginated data – fixed join condition
  const transactionsQuery = `
    SELECT
      t.*,
      m.name AS merchant,
      m.id AS merchant_id
    FROM transactions t
    LEFT JOIN receipts r ON r.transaction_id = t.id
    LEFT JOIN merchants m ON r.merchant_id = m.id
    ORDER BY ${orderColumn} ${safeSortOrder}
    LIMIT ? OFFSET ?
  `;

  const transactions = (await executeQuery(transactionsQuery, [
    limit,
    offset,
  ])) as Transaction[];
  const hasMore = offset + transactions.length < total;

  return {
    transactions,
    total,
    page,
    limit,
    hasMore,
  };
};
