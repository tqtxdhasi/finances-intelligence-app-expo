// types/transaction.ts

export interface Transaction {
  id: string;
  user_id: string;
  type: "expense" | "income";
  date: string; // ISO datetime
  amount: number;
  currency: string;
  payment_type?: string | null;
  category_id?: string | null;
  notes?: string | null;
  merchant?: string | null; // joined from receipt -> merchant
  merchant_id?: string | null;
  receipt_image?: string | null; // optional thumbnail
  created_at: string;
  updated_at: string;
}

export interface CreateTransactionDTO {
  userId: string;
  type: "expense" | "income";
  date: string;
  amount: number;
  currency: string;
  paymentType?: string;
  categoryId?: string;
  receiptId?: string; // if linking an existing receipt (only for expense)
  notes?: string;
}

export interface UpdateTransactionDTO {
  type?: "expense" | "income";
  date?: string;
  amount?: number;
  currency?: string;
  paymentType?: string;
  categoryId?: string;
  notes?: string;
}

export interface TransactionsListResponse {
  transactions: Transaction[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export { QueryParams } from "./receipt";
