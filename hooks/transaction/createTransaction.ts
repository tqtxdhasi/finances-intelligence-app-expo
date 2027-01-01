import { CreateTransactionDTO, Transaction } from "@/types/transaction";
import { useCallback, useState } from "react";
import { Alert } from "react-native";
import { executeQuery } from "../executeQuery";
export const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};
// Helper to ensure a default "Uncategorized" category exists
export const getOrCreateDefaultCategory = async (): Promise<string> => {
  const defaultCategoryName = "Uncategorized";
  const findQuery = "SELECT id FROM categories WHERE name = ? LIMIT 1";
  const result = await executeQuery(findQuery, [defaultCategoryName]);

  if (result && Array.isArray(result) && result.length > 0) {
    return result[0].id;
  }

  const categoryId = generateId();
  const now = new Date().toISOString();
  const insertQuery = `
    INSERT INTO categories (id, name, level, created_at)
    VALUES (?, ?, ?, ?)
  `;
  await executeQuery(insertQuery, [categoryId, defaultCategoryName, 0, now]);
  return categoryId;
};

// Validate foreign keys
const validateForeignKeys = async (data: CreateTransactionDTO) => {
  console.log("🔍 Validating transaction foreign keys:", data);

  // 1. User
  try {
    const userCheck = await executeQuery("SELECT id FROM users WHERE id = ?", [
      data.userId,
    ]);
    const userExists = Array.isArray(userCheck) && userCheck.length > 0;
    if (!userExists) {
      console.log("🆕 Creating missing user...");
      const now = new Date().toISOString();
      await executeQuery(
        `INSERT INTO users (id, email, name, default_country, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [data.userId, "user@example.com", "App User", "PL", now, now],
      );
    }
  } catch (error) {
    console.error("❌ User validation failed:", error);
    throw new Error(`User validation failed: ${error}`);
  }

  // 2. Category (optional)
  if (data.categoryId) {
    try {
      const catCheck = await executeQuery(
        "SELECT id FROM categories WHERE id = ?",
        [data.categoryId],
      );
      const catExists = Array.isArray(catCheck) && catCheck.length > 0;
      if (!catExists) {
        // If category doesn't exist, use default
        const defaultId = await getOrCreateDefaultCategory();
        data.categoryId = defaultId;
        console.log(`🔄 Using default category ${defaultId}`);
      }
    } catch (error) {
      console.error("❌ Category validation failed:", error);
      throw new Error(`Category validation failed: ${error}`);
    }
  } else {
    // If no category provided, assign default
    data.categoryId = await getOrCreateDefaultCategory();
  }

  // No receipt validation needed because we don't link to receipt from transaction
  return true;
};

// Main service function
export const createTransactionService = async (
  data: CreateTransactionDTO,
  attach?: (id: string, parent: { sql: string; params: unknown[] }) => Promise<void>,
  transactionId = generateId(),
): Promise<Transaction> => {
  const now = new Date().toISOString();

  // Validate/Create missing foreign keys
  await validateForeignKeys(data);

  console.log("📝 Creating transaction with data:", {
    transactionId,
    userId: data.userId,
    type: data.type,
    amount: data.amount,
    // receiptId: data.receiptId || null, // removed
  });

  const insertQuery = `
    INSERT INTO transactions (
      id, user_id, type, date, amount, currency,
      payment_type, category_id, notes,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  try {
    const params = [
      transactionId,
      data.userId,
      data.type,
      data.date,
      data.amount,
      data.currency || "USD", // ensure default currency
      data.paymentType || null,
      data.categoryId || null,
      data.notes || null,
      now,
      now,
    ];
    if (attach) await attach(transactionId, { sql: insertQuery, params });
    else await executeQuery(insertQuery, params);
  } catch (error) {
    console.error("❌ Failed to insert transaction:", error);
    throw new Error(`Failed to insert transaction: ${error}`);
  }

  // Retrieve the created transaction
  const getQuery = "SELECT * FROM transactions WHERE id = ?";
  const result = await executeQuery(getQuery, [transactionId]);

  if (!result || !Array.isArray(result) || result.length === 0) {
    throw new Error("Failed to retrieve created transaction");
  }

  const newTransaction = result[0] as Transaction;
  console.log("🎉 Transaction created successfully:", transactionId);
  return newTransaction;
};

// Hook
export const useCreateTransaction = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createTransaction = useCallback(async (data: CreateTransactionDTO) => {
    setLoading(true);
    setError(null);

    try {
      // Basic validation
      if (!data.userId) throw new Error("User ID is required");
      if (!data.date) throw new Error("Date is required");
      if (data.amount === undefined || data.amount === null)
        throw new Error("Amount is required");
      if (!data.type) throw new Error("Transaction type is required");
      if (!["expense", "income"].includes(data.type))
        throw new Error("Invalid transaction type");

      // For expense, receipt_id is not needed here (receipts are linked via transaction_id)
      // So we ignore receiptId entirely.

      const transaction = await createTransactionService(data);
      Alert.alert("Success", "Transaction created successfully!");
      return transaction;
    } catch (err: any) {
      console.error("Failed to create transaction:", err);
      const errorMessage = err.message || "Failed to create transaction";
      setError(errorMessage);
      Alert.alert("Error", errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    createTransaction,
    loading,
    error,
  };
};
