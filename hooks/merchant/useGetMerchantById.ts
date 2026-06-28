// hooks/merchant/useGetMerchantById.ts
import { Location } from "@/types/data";
import { MerchantWithStats } from "@/types/merchant";
import { useQuery } from "@tanstack/react-query";
import { executeQuery } from "../executeQuery";

const MERCHANT_QUERY_KEY = (id: string) => ["merchant", id] as const;

async function getMerchantById(id: string): Promise<MerchantWithStats | null> {
  const sql = `
    SELECT 
      m.id,
      m.name,
      m.alternative_names,
      m.domain,
      m.merchant_logo,
      m.industry_type,
      m.country_code,
      m.tax_registration_id,
      m.created_at,
      m.updated_at,
      COUNT(DISTINCT r.id) AS receiptCount,
      COALESCE(SUM(t.amount), 0) AS totalSpent,
      COALESCE(
        json_group_array(
          DISTINCT json_object(
            'id', l.id,
            'location_address', l.location_address,
            'city', l.city,
            'province', l.province,
            'country_code', l.country_code,
            'zip', l.zip,
            'latitude', l.latitude,
            'longitude', l.longitude
          )
        ),
        '[]'
      ) AS locations_json
    FROM merchants m
    LEFT JOIN receipts r ON m.id = r.merchant_id
    LEFT JOIN transactions t ON r.transaction_id = t.id
    LEFT JOIN merchant_locations ml ON m.id = ml.merchant_id
    LEFT JOIN locations l ON ml.location_id = l.id
    WHERE m.id = ?
    GROUP BY m.id
  `;

  const rows = await executeQuery(sql, [id]);
  if (!rows || rows.length === 0) return null;

  const row = rows[0];
  let locations: Location[] = [];
  try {
    const parsed = JSON.parse(row.locations_json);
    if (Array.isArray(parsed)) {
      locations = parsed.filter((loc: any) => loc !== null && loc.id !== null);
    }
  } catch (e) {
    console.warn("Failed to parse locations JSON for merchant", row.id, e);
  }

  return {
    id: row.id,
    name: row.name,
    alternative_names: row.alternative_names
      ? JSON.parse(row.alternative_names)
      : null,
    domain: row.domain,
    merchant_logo: row.merchant_logo,
    industry_type: row.industry_type,
    country_code: row.country_code,
    tax_registration_id: row.tax_registration_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    receiptCount: row.receiptCount,
    totalSpent: row.totalSpent,
    locations,
  };
}

export const useGetMerchantById = (id: string) => {
  return useQuery({
    queryKey: MERCHANT_QUERY_KEY(id),
    queryFn: () => getMerchantById(id),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    enabled: !!id,
  });
};
