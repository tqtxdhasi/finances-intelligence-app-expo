// hooks/receipt/useReceiptDetail.ts
import { Receipt, ReceiptItem, UpdateReceiptDTO } from "@/types/receipt";
import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { receiptLines } from "./attachReceipt";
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
  name: string;
  code?: string;
  priceIsTotal?: boolean;
  productId?: string;
  discount?: string;
  quantity: string;
  unit: string; // maps to unit_of_measure
  price: string; // maps to unit_price
}

function editableLine(item: ReceiptItem): EditableItem {
  const unit = item.unit_of_measure || "pcs";
  const measured = ["kg", "g", "ml", "l"].includes(unit);
  const converted = !measured && !!item.normalized_quantity && !!item.normalized_unit;
  const priceIsTotal = measured || converted;
  return {
    id: item.id,
    name: item.product_name || item.raw_name || "",
    code: item.raw_name || "",
    productId: item.product_id ?? undefined,
    quantity: String(converted ? item.normalized_quantity : item.quantity),
    unit: converted ? item.normalized_unit! : unit,
    priceIsTotal,
    price: priceIsTotal
      ? (item.total_price + (item.discount_amount ?? 0)).toFixed(2)
      : String(item.unit_price),
    discount: String(item.discount_amount ?? 0),
  };
}

interface EditableReceipt {
  merchant: string; // read‑only, but stored for display
  date: string;
  time: string;
  currency: string;
  items: EditableItem[];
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
        const receiptData = data as ReceiptWithDetails;
        setReceipt(receiptData);
        // Split date and time
        const dateParts = receiptData.date.split("T");
        const dateStr = dateParts[0];
        const timeStr = dateParts[1]?.slice(0, 8) || "";
        setEditData({
          merchant: receiptData.merchant_name || "",
          date: dateStr,
          time: timeStr,
          currency: receiptData.currency,
          items: (receiptData.items || []).map(editableLine),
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

    if (editData.items.length === 0) {
      Alert.alert("Error", "At least one item is required");
      return;
    }

    setSaving(true);
    try {
      const lines = receiptLines(editData.items);
      const total = lines.reduce((sum, line) => sum + Math.round(line.totalPrice * 100), 0) / 100;

      const updateDto: UpdateReceiptDTO = {
        date: `${editData.date}T${editData.time || "00:00:00"}.000Z`,
        currency: editData.currency,
        totalAmount: total,
        items: lines.map((line, index) => {
          const id = editData.items[index].id;
          return { ...line, id: id.startsWith("temp-") ? undefined : id };
        }),
      };

      await updateReceiptById(id, updateDto);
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
      const dateParts = receipt.date.split("T");
      setEditData({
        merchant: receipt.merchant_name || "",
        date: dateParts[0],
        time: dateParts[1]?.slice(0, 8) || "",
        currency: receipt.currency,
        items: (receipt.items || []).map(editableLine),
      });
    }
    setIsEditing(false);
  };

  // Changed: accepts updates object instead of separate field+value
  const updateItem = (itemId: string, updates: Partial<EditableItem>) => {
    if (!editData) return;
    setEditData({
      ...editData,
      items: editData.items.map((item) =>
        item.id === itemId ? { ...item, ...updates } : item,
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
