// hooks/merchant/searchMerchants.ts
import { MerchantWithLocations } from "@/types/merchant";
import { executeQuery } from "../executeQuery";

export async function searchMerchants(
  query: string,
): Promise<MerchantWithLocations[]> {
  if (!query.trim()) return [];

  const searchPattern = `%${query}%`;
  const sql = `
    SELECT m.*
    FROM merchants m
    WHERE m.name LIKE ? 
      OR EXISTS (
        SELECT 1 FROM json_each(m.alternative_names) 
        WHERE value LIKE ?
      )
      ORDER BY 
      CASE WHEN m.name LIKE ? THEN 1 ELSE 2 END,
      m.name ASC
    LIMIT 20
  `;
  const merchants = await executeQuery(sql, [
    searchPattern,
    searchPattern,
    `${query}%`,
  ]);

  const result: MerchantWithLocations[] = [];
  for (const merchant of merchants) {
    const locationsSql = `
      SELECT l.* FROM locations l
      JOIN merchant_locations ml ON ml.location_id = l.id
      WHERE ml.merchant_id = ?
      ORDER BY l.city, l.location_address
    `;
    const locations = await executeQuery(locationsSql, [merchant.id]);
    result.push({ ...merchant, locations: locations || [] });
  }
  return result;
}
