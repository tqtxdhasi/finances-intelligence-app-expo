import type {
  CreateMerchantDTO,
  MerchantWithLocations,
} from "@/types/merchant";
import { executeBatch } from "../executeQuery";

export const merchantResultKey = (picker: string) =>
  ["created-merchant", picker] as const;

const generateId = () => {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
};

export const createMerchant = async (
  data: CreateMerchantDTO,
): Promise<MerchantWithLocations> => {
  const merchantId = generateId();
  const now = new Date().toISOString();

  // 1. Insert merchant
  const merchantQuery = `
    INSERT INTO merchants (
      id, name, alternative_names, domain,
      merchant_logo, industry_type, country_code, tax_registration_id,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const batch: { sql: string; params: unknown[] }[] = [
    {
      sql: merchantQuery,
      params: [
        merchantId,
        data.name,
        JSON.stringify(data.alternative_names) || null,
        data.domain || null,
        data.merchant_logo || null,
        data.industry_type || null,
        data.country_code || null,
        data.tax_registration_id || null,
        now,
        now,
      ],
    },
  ];

  // Allocate the actual database IDs once, so the picker can select the saved
  // rows even when another merchant has an identical name.
  const locations = (data.locations ?? []).map((loc) => ({
    ...loc,
    id: generateId(),
    created_at: now,
    updated_at: now,
  }));
  for (const loc of locations) {
    const locationQuery = `
        INSERT INTO locations (
          id, location_address, city, province,
          country_code, zip, external_place_id, latitude, longitude,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
    batch.push({
      sql: locationQuery,
      params: [
        loc.id,
        loc.location_address,
        loc.city,
        loc.province || null,
        loc.country_code,
        loc.zip,
        loc.external_place_id || null,
        loc.latitude ?? null,
        loc.longitude ?? null,
        now,
        now,
      ],
    });

    // Link merchant <-> location in junction table
    const linkQuery = `
        INSERT INTO merchant_locations (merchant_id, location_id)
        VALUES (?, ?)
      `;
    batch.push({ sql: linkQuery, params: [merchantId, loc.id] });
  }
  await executeBatch(batch);
  return {
    ...data,
    id: merchantId,
    created_at: now,
    updated_at: now,
    locations,
  };
};
