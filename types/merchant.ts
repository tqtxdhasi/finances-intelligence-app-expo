export interface Merchant {
  id: string;
  name: string;
  alternative_names?: string | null;
  domain?: string | null;
  merchant_logo?: string | null;
  industry_type?: string | null;
  country_code?: string | null;
  tax_registration_id?: string | null;
  created_at: string;
  updated_at: string;
  // Aggregated fields (computed, not stored in merchants table)
  receiptCount?: number;
  totalSpent?: number | 0;
  locations?: Location[];
}

// Junction table between merchants and locations
export interface MerchantLocation {
  merchant_id: string;
  location_id: string;
}

export interface MerchantCategoryConstraint {
  merchant_id: string;
  root_category_id: string;
}

// For merchant creation (matches your SQL insert)
export interface CreateMerchantDTO {
  name: string;
  alternative_names?: string;
  domain?: string;
  merchant_logo?: string;
  industry_type?: string;
  country_code?: string;
  tax_registration_id?: string;
  locations?: Omit<Location, "id" | "created_at" | "updated_at">[];
}

// For editing a merchant (including its locations)
export interface UpdateMerchantDTO {
  name?: string;
  alternative_names?: string | null;
  domain?: string | null;
  merchant_logo?: string | null;
  industry_type?: string | null;
  country_code?: string | null;
  tax_registration_id?: string | null;
  locations?: Location[]; // full replacement of linked locations
}

export interface MerchantWithStats extends Merchant {
  receiptCount: number; // made required (always provided by the query)
  totalSpent: number; // made required
}
