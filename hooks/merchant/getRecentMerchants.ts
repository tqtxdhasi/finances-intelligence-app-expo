// hooks/merchant/getRecentMerchants.ts
import { Location } from "@/types/data";
import { MerchantWithLocations } from "@/types/merchant";
import { executeQuery } from "../executeQuery";

async function getLocationsForMerchant(
  merchantId: string,
): Promise<Location[]> {
  const sql = `
    SELECT l.*
    FROM locations l
    JOIN merchant_locations ml ON ml.location_id = l.id
    WHERE ml.merchant_id = ?
    ORDER BY l.city, l.location_address
  `;
  return await executeQuery(sql, [merchantId]);
}

export async function getRecentMerchants(
  limit = 10,
): Promise<MerchantWithLocations[]> {
  // Order by most recent receipt, then by receipt count
  const sql = `
    SELECT m.*
    FROM merchants m
    LEFT JOIN view_legacy_receipts v ON v.merchant_id = m.id
    GROUP BY m.id
    ORDER BY MAX(v.date) DESC, COUNT(v.id) DESC
    LIMIT ?
  `;
  const merchants = await executeQuery(sql, [limit]);

  const result: MerchantWithLocations[] = [];
  for (const merchant of merchants) {
    const locations = await getLocationsForMerchant(merchant.id);
    result.push({ ...merchant, locations });
  }
  return result;
}
