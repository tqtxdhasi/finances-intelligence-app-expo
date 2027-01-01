// hooks/receipt/getAllReceipts.ts
import { QueryParams, ReceiptsListResponse } from "../../types/receipt";
import { executeQuery } from "../executeQuery";

export const getAllReceipts = async (
  params: QueryParams = {},
): Promise<ReceiptsListResponse> => {
  const {
    page = 1,
    limit = 20,
    search,
    sortBy = "date",
    sortOrder = "DESC",
    dateFrom,
    dateTo,
    minTotal,
    maxTotal,
    currency,
    merchantId,
    locationId,
  } = params;

  const offset = (page - 1) * limit;

  // ---------- Build WHERE clause ----------
  const conditions: string[] = [];
  const queryParams: any[] = [];

  // Search: by merchant name OR item raw_name (using EXISTS)
  if (search) {
    conditions.push(`
      (m.name LIKE ? OR EXISTS (
        SELECT 1 FROM receipt_items ri
        LEFT JOIN products p ON p.id=ri.product_id
        WHERE ri.receipt_id = r.id AND (ri.raw_name LIKE ? OR p.name LIKE ?)
      ))
    `);
    const searchPattern = `%${search}%`;
    queryParams.push(searchPattern, searchPattern, searchPattern);
  }

  if (dateFrom) {
    conditions.push("t.date >= ?");
    queryParams.push(dateFrom);
  }
  if (dateTo) {
    conditions.push("t.date <= ?");
    queryParams.push(dateTo);
  }
  if (minTotal !== undefined && minTotal !== null) {
    conditions.push("t.amount >= ?");
    queryParams.push(minTotal);
  }
  if (maxTotal !== undefined && maxTotal !== null) {
    conditions.push("t.amount <= ?");
    queryParams.push(maxTotal);
  }
  if (currency) {
    conditions.push("t.currency = ?");
    queryParams.push(currency);
  }
  if (merchantId) {
    conditions.push("r.merchant_id = ?");
    queryParams.push(merchantId);
  }
  if (locationId) {
    conditions.push("r.location_id = ?");
    queryParams.push(locationId);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  // ---------- Count total matching receipts ----------
  const countQuery = `
    SELECT COUNT(*) as total
    FROM receipts r
    INNER JOIN transactions t ON r.transaction_id = t.id
    INNER JOIN merchants m ON r.merchant_id = m.id
    ${whereClause}
  `;
  const countResult = await executeQuery(countQuery, queryParams);
  const total = countResult[0]?.total || 0;

  // ---------- Determine sort column ----------
  const sortColumnMap: Record<string, string> = {
    date: "t.date",
    merchant: "m.name",
    total: "t.amount",
    created_at: "r.created_at",
    updated_at: "r.updated_at",
  };
  const safeSortBy = sortColumnMap[sortBy] || "t.date";
  const safeSortOrder = sortOrder.toUpperCase() === "ASC" ? "ASC" : "DESC";

  // ---------- Fetch paginated receipts ----------
  const receiptsQuery = `
    SELECT
      r.id,
      r.merchant_id,
      r.location_id,
      r.subtotal_amount,
      r.tax_amount,
      r.items_count,
      r.image_path,
      r.created_at,
      r.updated_at,
      t.user_id,
      t.date,
      t.amount AS total_amount,
      t.currency,
      t.payment_type,
      m.name AS merchant_name
    FROM receipts r
    INNER JOIN transactions t ON r.transaction_id = t.id
    INNER JOIN merchants m ON r.merchant_id = m.id
    ${whereClause}
    ORDER BY ${safeSortBy} ${safeSortOrder}
    LIMIT ? OFFSET ?
  `;
  const receipts = await executeQuery(receiptsQuery, [
    ...queryParams,
    limit,
    offset,
  ]);

  // ---------- Fetch items for all receipts (one extra query) ----------
  const receiptIds = receipts.map((r: any) => r.id);
  let itemsMap: Record<string, any[]> = {};
  if (receiptIds.length) {
    const itemsQuery = `
      SELECT *
      FROM receipt_items
      WHERE receipt_id IN (${receiptIds.map(() => "?").join(",")})
      ORDER BY created_at ASC
    `;
    const allItems = await executeQuery(itemsQuery, receiptIds);
    itemsMap = allItems.reduce((acc: any, item: any) => {
      if (!acc[item.receipt_id]) acc[item.receipt_id] = [];
      acc[item.receipt_id].push(item);
      return acc;
    }, {});
  }

  // ---------- Combine and return ----------
  const receiptsWithItems = receipts.map((receipt: any) => ({
    ...receipt,
    items: itemsMap[receipt.id] || [],
  }));

  const hasMore = offset + receipts.length < total;

  return {
    receipts: receiptsWithItems,
    total,
    page,
    limit,
    hasMore,
  };
};
