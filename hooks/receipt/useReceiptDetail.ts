// hooks/receipt/useReceiptDetail.ts
import { Receipt, ReceiptItem, UpdateReceiptDTO } from "@/types/receipt";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { deleteReceiptById } from "./deleteReceiptById";
import { getReceiptById } from "./getReceiptById";
import { updateReceiptById } from "./updateReceiptById";

// Extended receipt type – includes joined transaction & merchant fields
interface ReceiptWithDetails extends Receipt {
  date: string; // from transactions.date
  total_amount: number; // from transactions.amount
  currency: string; // from transactions.currency
  payment_type?: string;
  merchant_name: string; // from merchants.name
  items: ReceiptItem[]; // we add the items array here
}

// UI‑friendly item for editing
interface EditableItem {
  id: string;
  name: string; // maps to raw_name
  quantity: string;
  unit: string; // maps to unit_of_measure
  price: string; // maps to unit_price
}

interface EditableReceipt {
  date: string;
  currency: string;
  items: EditableItem[];
  // merchant name is read‑only, not editable here
}

export const useReceiptDetail = (id: string) => {
  const [receipt, setReceipt] = useState<ReceiptWithDetails | null>(null);
  const [editData, setEditData] = useState<EditableReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const loadReceipt = async () => {
    setLoading(true);
    try {
      const data = await getReceiptById(id);
      if (data) {
        // Cast to extended type (your getReceiptById should return these joined fields)
        const receiptData = data as ReceiptWithDetails;
        setReceipt(receiptData);
        setEditData({
          date: receiptData.date.split("T")[0],
          currency: receiptData.currency || "USD",
          items: (receiptData.items || []).map((item: ReceiptItem) => ({
            id: item.id,
            name: item.raw_name || "",
            quantity: item.quantity.toString(),
            unit: item.unit_of_measure || "",
            price: item.unit_price.toString(),
          })),
        });
      } else {
        Alert.alert("Error", "Receipt not found");
        return false;
      }
    } catch (error) {
      console.error("Failed to load receipt:", error);
      Alert.alert("Error", "Failed to load receipt");
      return false;
    } finally {
      setLoading(false);
    }
    return true;
  };

  const handleSave = async () => {
    if (!editData || !receipt) return;

    // Validate – at least one item
    if (editData.items.length === 0) {
      Alert.alert("Error", "At least one item is required");
      return;
    }

    setSaving(true);
    try {
      // Compute total from items
      const total = editData.items.reduce(
        (sum, item) =>
          sum +
          (parseFloat(item.quantity) || 0) * (parseFloat(item.price) || 0),
        0,
      );

      // Build update DTO
      const updateDto: UpdateReceiptDTO = {
        date: editData.date,
        currency: editData.currency,
        totalAmount: total,
        // Merchant name is read‑only – we don't update it here.
        // If you need to update merchant name, you must update the merchants table separately.
        items: editData.items.map((item) => ({
          id: item.id.startsWith("temp-") ? undefined : item.id,
          rawName: item.name,
          quantity: parseFloat(item.quantity) || 0,
          unitPrice: parseFloat(item.price) || 0,
          totalPrice:
            (parseFloat(item.quantity) || 0) * (parseFloat(item.price) || 0),
          unitOfMeasure: item.unit || undefined,
        })),
      };

      await updateReceiptById(id, updateDto);
      // Reload fresh data
      await loadReceipt();
      setIsEditing(false);
      Alert.alert("Success", "Receipt updated successfully");
    } catch (error) {
      console.error("Failed to update receipt:", error);
      Alert.alert("Error", "Failed to update receipt");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (onSuccess?: () => void) => {
    Alert.alert(
      "Delete Receipt",
      "Are you sure you want to delete this receipt? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setLoading(true);
            try {
              await deleteReceiptById(id);
              Alert.alert("Success", "Receipt deleted successfully", [
                { text: "OK", onPress: onSuccess },
              ]);
            } catch (error) {
              console.error("Failed to delete receipt:", error);
              Alert.alert("Error", "Failed to delete receipt");
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  const startEditing = () => setIsEditing(true);

  const cancelEditing = () => {
    if (receipt) {
      setEditData({
        date: receipt.date.split("T")[0],
        currency: receipt.currency || "USD",
        items: (receipt.items || []).map((item: ReceiptItem) => ({
          id: item.id,
          name: item.raw_name || "",
          quantity: item.quantity.toString(),
          unit: item.unit_of_measure || "",
          price: item.unit_price.toString(),
        })),
      });
    }
    setIsEditing(false);
  };

  const updateItem = (
    itemId: string,
    field: keyof EditableItem,
    value: string,
  ) => {
    if (!editData) return;
    setEditData({
      ...editData,
      items: editData.items.map((item) =>
        item.id === itemId ? { ...item, [field]: value } : item,
      ),
    });
  };

  const addItem = () => {
    if (!editData) return;
    const newItem: EditableItem = {
      id: `temp-${Date.now()}`,
      name: "",
      quantity: "1",
      unit: "pcs",
      price: "",
    };
    setEditData({
      ...editData,
      items: [...editData.items, newItem],
    });
  };

  const removeItem = (itemId: string) => {
    if (!editData) return;
    if (editData.items.length === 1) {
      Alert.alert("Cannot Remove", "At least one item is required");
      return;
    }
    setEditData({
      ...editData,
      items: editData.items.filter((item) => item.id !== itemId),
    });
  };

  const calculateTotal = (): string => {
    if (!editData) return "0.00";
    const sum = editData.items.reduce((acc, item) => {
      const price = parseFloat(item.price) || 0;
      const qty = parseFloat(item.quantity) || 0;
      return acc + price * qty;
    }, 0);
    return sum.toFixed(2);
  };

  useEffect(() => {
    if (id) loadReceipt();
  }, [id]);

  return {
    receipt,
    editData,
    loading,
    saving,
    isEditing,
    startEditing,
    cancelEditing,
    handleSave,
    handleDelete,
    updateItem,
    addItem,
    removeItem,
    calculateTotal,
  };
};
