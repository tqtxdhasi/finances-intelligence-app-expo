import { executeBatch } from "./executeQuery";

export async function clearDatabase() {
  // Delete children first, in one transaction with foreign keys enabled.
  await executeBatch(
    [
      "receipt_items",
      "receipts",
      "transactions",
      "product_aliases",
      "products",
      "merchant_category_constraints",
      "merchant_locations",
      "locations",
      "merchants",
      "categories",
      "users",
      "finance_media",
    ].map((table) => ({ sql: "DELETE FROM " + table })),
  );
}
