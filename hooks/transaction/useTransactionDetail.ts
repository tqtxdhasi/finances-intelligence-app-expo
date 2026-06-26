// hooks/useTransactionDetail.ts
import { Transaction, UpdateTransactionDTO } from "@/types/transaction";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { deleteTransactionById } from "./deleteTransactionById";
import { getTransactionById } from "./getTransactionById";
import { updateTransactionById } from "./updateTransactionById";

interface EditableTransaction {
  type: "expense" | "income";
  date: string; // YYYY-MM-DD
  amount: string;
  currency: string;
  paymentType: string;
  categoryId: string; // category ID (could be empty)
  notes: string;
}

export const useTransactionDetail = (id: string) => {
  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [editData, setEditData] = useState<EditableTransaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Load transaction and populate editData
  const loadTransaction = async (): Promise<boolean> => {
    setLoading(true);
    try {
      const data = await getTransactionById(id);
      if (data) {
        setTransaction(data);
        setEditData({
          type: data.type,
          date: data.date.split("T")[0], // YYYY-MM-DD
          amount: data.amount.toString(),
          currency: data.currency,
          paymentType: data.payment_type || "",
          categoryId: data.category_id || "",
          notes: data.notes || "",
        });
        return true;
      } else {
        Alert.alert("Error", "Transaction not found");
        return false;
      }
    } catch (error) {
      console.error("Failed to load transaction:", error);
      Alert.alert("Error", "Failed to load transaction");
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Save edited transaction
  const handleSave = async () => {
    if (!editData) return;

    // Basic validations
    if (
      !editData.amount ||
      isNaN(parseFloat(editData.amount)) ||
      parseFloat(editData.amount) <= 0
    ) {
      Alert.alert("Error", "Please enter a valid positive amount");
      return;
    }
    if (!editData.date) {
      Alert.alert("Error", "Date is required");
      return;
    }
    if (!["expense", "income"].includes(editData.type)) {
      Alert.alert("Error", "Invalid transaction type");
      return;
    }

    setSaving(true);
    try {
      const updateDto: UpdateTransactionDTO = {
        type: editData.type,
        date: editData.date,
        amount: parseFloat(editData.amount),
        currency: editData.currency,
        paymentType: editData.paymentType || undefined,
        categoryId: editData.categoryId || undefined,
        notes: editData.notes || undefined,
      };

      const updated = await updateTransactionById(id, updateDto);
      setTransaction(updated);
      // Refresh editData from updated transaction
      setEditData({
        type: updated.type,
        date: updated.date.split("T")[0],
        amount: updated.amount.toString(),
        currency: updated.currency,
        paymentType: updated.payment_type || "",
        categoryId: updated.category_id || "",
        notes: updated.notes || "",
      });
      setIsEditing(false);
      Alert.alert("Success", "Transaction updated successfully");
    } catch (error: any) {
      console.error("Failed to update transaction:", error);
      Alert.alert("Error", error.message || "Failed to update transaction");
    } finally {
      setSaving(false);
    }
  };

  // Delete transaction with confirmation
  const handleDelete = async (onSuccess?: () => void) => {
    Alert.alert(
      "Delete Transaction",
      "Are you sure you want to delete this transaction? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setLoading(true);
            try {
              await deleteTransactionById(id);
              Alert.alert("Success", "Transaction deleted successfully", [
                { text: "OK", onPress: onSuccess },
              ]);
            } catch (error) {
              console.error("Failed to delete transaction:", error);
              Alert.alert("Error", "Failed to delete transaction");
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  // Editing controls
  const startEditing = () => setIsEditing(true);
  const cancelEditing = () => {
    if (transaction && editData) {
      // Reset editData to current transaction values
      setEditData({
        type: transaction.type,
        date: transaction.date.split("T")[0],
        amount: transaction.amount.toString(),
        currency: transaction.currency,
        paymentType: transaction.payment_type || "",
        categoryId: transaction.category_id || "",
        notes: transaction.notes || "",
      });
    }
    setIsEditing(false);
  };

  // Update a single field in editData
  const updateField = <K extends keyof EditableTransaction>(
    field: K,
    value: EditableTransaction[K],
  ) => {
    if (!editData) return;
    setEditData({ ...editData, [field]: value });
  };

  // Load on mount or id change
  useEffect(() => {
    if (id) {
      loadTransaction();
    }
  }, [id]);

  return {
    transaction, // The full Transaction object (read‑only)
    editData, // Editable copy (for form binding)
    loading, // Initial loading state
    saving, // Saving in progress
    isEditing, // Whether edit mode is active
    startEditing,
    cancelEditing,
    handleSave,
    handleDelete,
    updateField, // (field, value) => void
    loadTransaction, // Expose to manually reload
  };
};
