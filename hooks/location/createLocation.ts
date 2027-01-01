// hooks/location/createLocation.ts
import type { Location } from "@/types/data";
import { executeBatch } from "../executeQuery";

export const locationResultKey = (picker: string) =>
  ["created-location", picker] as const;

export type CreateLocationDTO = Omit<
  Location,
  "id" | "created_at" | "updated_at"
>;

const generateId = () =>
  Math.random().toString(36).substring(2) + Date.now().toString(36);

export const createLocation = async (
  merchantId: string,
  data: CreateLocationDTO,
): Promise<Location> => {
  const id = generateId();
  const now = new Date().toISOString();

  await executeBatch([
    {
      sql: `
        INSERT INTO locations (
          id, location_address, city, province,
          country_code, zip, external_place_id, latitude, longitude,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      params: [
        id,
        data.location_address,
        data.city,
        data.province ?? null,
        data.country_code,
        data.zip,
        data.external_place_id ?? null,
        data.latitude ?? null,
        data.longitude ?? null,
        now,
        now,
      ],
    },
    {
      sql: `INSERT INTO merchant_locations (merchant_id, location_id) VALUES (?, ?)`,
      params: [merchantId, id],
    },
  ]);

  return {
    id,
    location_address: data.location_address,
    city: data.city,
    province: data.province ?? null,
    country_code: data.country_code,
    zip: data.zip,
    external_place_id: data.external_place_id ?? null,
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
    created_at: now,
    updated_at: now,
  };
};
