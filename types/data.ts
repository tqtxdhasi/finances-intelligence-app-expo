// ========== Core Entities ==========

export interface User {
  id: string;
  email: string;
  name?: string | null;
  default_currency: string;
  default_country: string;
  created_at: string;
  updated_at: string;
}

export interface Location {
  id: string;
  location_address: string;
  city: string;
  province?: string | null;
  country_code: string;
  zip: string;
  external_place_id?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  taxonomy_id?: string | null;
  name: string;
  parent_id?: string | null;
  level?: number | null;
  created_at: string;
}

export interface Product {
  id: string;
  name: string;
  category_id?: string | null;
  default_unit: string | null;
  user_id?: string | null; // user who discovered it
  created_at: string;
  // Aggregated fields (computed)
  normalizedName?: string;
  occurrenceCount?: number;
  kilograms?: number | null;
  litres?: number | null;
  totalSpent?: number;
  category?: string; // optional category name
}

export interface CreateProductDTO {
  name: string; // required product name
  categoryId?: string; // optional category ID
  defaultUnit?: string; // optional default unit of measure
  aliases?: string[]; // optional list of raw receipt names (for product_aliases)
}

export interface ProductAlias {
  id: string;
  product_id: string;
  raw_receipt_name: string;
}

// ========== DTOs (Data Transfer Objects) ==========

export interface CreateCategoryDTO {
  name: string;
  parentId?: string | null;
}

export interface CategoryTreeNode extends Category {
  subcategories: CategoryTreeNode[];
}
