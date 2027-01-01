import type { ReviewLine } from "@/vendor/receiptlab";

export interface FormReceiptItem extends ReviewLine {
  id: string;
  code?: string;
  suggestedProduct?: { id: string; name: string; code: string };
  rejectedProduct?: { id: string; code: string };
  productId?: string;
}

export interface Receipt {
  id: string;
  merchant_id: string;
  location_id?: string | null;
  subtotal_amount?: number | null;
  tax_amount?: number | null; // default 0 in DB
  items_count?: number | null;
  image_path?: string | null;
  created_at: string;
  updated_at: string;
}

// types/receipt.ts
export interface CreateReceiptDTO {
  // ---- Required for transaction ----
  userId: string; // who owns this receipt
  date: string; // ISO datetime (e.g., "2026-06-25T10:00:00Z")
  totalAmount: number; // total paid (will be stored in transaction.amount)
  currency: string;
  paymentType?: string; // e.g., "cash", "card"

  // ---- Required for receipt ----
  merchantId: string;
  locationId?: string; // optional
  subtotalAmount?: number; // before tax
  taxAmount?: number; // default 0 in DB
  itemsCount?: number; // can be computed from items.length
  imagePath?: string; // URI

  // ---- Line items ----
  items: {
    rawName: string;
    productId?: string;
    productName?: string;
    rejectedProduct?: { id: string; code: string };
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    discountAmount?: number;
    unitOfMeasure?: string;
  }[];
}

// ============================================================
// UPDATE DTO – all fields optional, only receipt-table columns
// ============================================================
export interface UpdateReceiptDTO {
  // ---- Receipt fields ----
  merchantId?: string;
  locationId?: string;
  subtotalAmount?: number;
  taxAmount?: number;
  itemsCount?: number; // optional – will be auto‑computed from items if not provided
  imagePath?: string;

  // ---- Transaction fields (for updating the linked transaction) ----
  date?: string; // ISO datetime
  totalAmount?: number; // new total
  currency?: string;
  paymentType?: string;

  // ---- Items (full replacement) ----
  items?: {
    id?: string; // if present, update existing; if absent, insert new
    rawName: string;
    productId?: string;
    productName?: string;
    rejectedProduct?: { id: string; code: string };
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    discountAmount?: number;
    unitOfMeasure?: string;
  }[];
}

// ============================================================
// LIST RESPONSE & QUERY PARAMS
// ============================================================
export interface ReceiptsListResponse {
  receipts: Receipt[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface QueryParams {
  page?: number;
  limit?: number;
  search?: string; // search by merchant name or item raw_name
  sortBy?: "date" | "merchant" | "total" | "created_at" | "updated_at";
  sortOrder?: "ASC" | "DESC";
  // Date filters
  dateFrom?: string; // ISO date string
  dateTo?: string;
  // Amount filters
  minTotal?: number;
  maxTotal?: number;
  currency?: string;
  // Additional filters (optional)
  merchantId?: string;
  locationId?: string;
  minSubtotal?: number;
  maxSubtotal?: number;
  minTax?: number;
  maxTax?: number;
}

export interface ReceiptItem {
  id: string;
  receipt_id: string;
  product_id?: string | null;
  category_id?: string | null;
  raw_name?: string | null;
  product_name?: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  unit_of_measure?: string | null;
  normalized_quantity?: number | null;
  normalized_unit?: string | null;
  discount_amount?: number | null;
  created_at: string;
  updated_at: string;
}

export interface ReceiptFile {
  uri: string;
  type: string;
  name: string;
}

export interface ReceiptInput {
  merchantId: string;
  locationId?: string;
  subtotalAmount?: number;
  taxAmount?: number;
  itemsCount?: number;
  imagePath?: string;
  items: {
    rawName: string;
    productId?: string;
    productName?: string;
    rejectedProduct?: { id: string; code: string };
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    discountAmount?: number;
    unitOfMeasure?: string;
  }[];
}
