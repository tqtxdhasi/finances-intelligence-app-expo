// app/transaction/add.tsx
import CategoryField from "@/components/add/CategoryField";
import CurrencyField from "@/components/add/CurrencyField";
import DateField from "@/components/add/DateField";
import FileUploadSection from "@/components/add/FileUploadSection";
import MerchantField from "@/components/add/MerchantField";
import PaymentTypeField from "@/components/add/PaymentTypeField";
import ReceiptItemsSection from "@/components/add/ReceiptItemsSection";
import TimeField from "@/components/add/TimeField";
import { useCreateReceipt } from "@/hooks/receipt/createReceipt";
import { useCreateTransaction } from "@/hooks/transaction/createTransaction";
import { useSettingsStore } from "@/stores/settingsStore";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useUser } from "../../hooks/useUser";
import { CreateReceiptDTO, ReceiptFile } from "../../types/receipt";

// Reuse the FormReceiptItem interface from AddScreen
export interface FormReceiptItem {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  price: string;
  code?: string;
}

export default function AddTransactionScreen() {
  const router = useRouter();
  const { colors, styles: themeStyles } = useTheme();
  const { userId, loading: userLoading } = useUser();
  const { createTransaction } = useCreateTransaction();
  const { createReceipt } = useCreateReceipt();
  const { currency: userCurrency } = useSettingsStore();

  // Transaction form state
  const [type, setType] = useState<"expense" | "income">("expense");
  const [merchantName, setMerchantName] = useState("");
  const [merchantAddress, setMerchantAddress] = useState("");
  const [merchantId, setMerchantId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(userCurrency || "USD");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [time, setTime] = useState("");
  const [paymentType, setPaymentType] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Receipt attachment state (only for expenses)
  const [attachReceipt, setAttachReceipt] = useState(false);
  const [receiptItems, setReceiptItems] = useState<FormReceiptItem[]>([
    {
      id: Date.now().toString(),
      name: "",
      quantity: "1",
      unit: "pcs",
      price: "",
    },
  ]);
  const [receiptFile, setReceiptFile] = useState<ReceiptFile | null>(null);

  React.useEffect(() => {
    setCurrency(userCurrency || "USD");
  }, [userCurrency]);

  // Reset receipt items when toggling off
  React.useEffect(() => {
    if (!attachReceipt) {
      setReceiptItems([
        {
          id: Date.now().toString(),
          name: "",
          quantity: "1",
          unit: "pcs",
          price: "",
        },
      ]);
      setReceiptFile(null);
    }
  }, [attachReceipt]);

  const handleMerchantSelect = (merchant: {
    id: string;
    name: string;
    address: string;
    locationId?: string;
  }) => {
    setMerchantName(merchant.name);
    setMerchantAddress(merchant.address);
    setMerchantId(merchant.id);
  };

  const handleCategorySelect = (id: string, name: string) => {
    setCategoryId(id);
    setCategoryName(name);
  };

  // Receipt items management (copied from AddScreen)
  const addNewReceiptItem = () => {
    const newItem: FormReceiptItem = {
      id: Date.now().toString(),
      name: "",
      quantity: "1",
      unit: "pcs",
      price: "",
    };
    setReceiptItems([...receiptItems, newItem]);
  };

  const removeReceiptItem = (id: string) => {
    if (receiptItems.length === 1) {
      Alert.alert("Cannot Remove", "At least one receipt item is required");
      return;
    }
    setReceiptItems(receiptItems.filter((item) => item.id !== id));
  };

  const updateReceiptItem = (id: string, updates: Partial<FormReceiptItem>) => {
    setReceiptItems(
      receiptItems.map((item) =>
        item.id === id ? { ...item, ...updates } : item,
      ),
    );
  };

  // Calculate total from receipt items
  const calculateReceiptTotal = () => {
    const sum = receiptItems.reduce((acc, item) => {
      const price = parseFloat(item.price) || 0;
      const quantity = parseFloat(item.quantity) || 0;
      return acc + price * quantity;
    }, 0);
    return sum;
  };

  // Auto‑update transaction amount when receipt items change
  React.useEffect(() => {
    if (attachReceipt) {
      const total = calculateReceiptTotal();
      setAmount(total > 0 ? total.toFixed(2) : "");
    }
  }, [receiptItems, attachReceipt]);

  const validateAndSave = async () => {
    // Validate common fields
    if (!userId) {
      Alert.alert("Error", "User not authenticated.");
      return;
    }
    if (!merchantId) {
      Alert.alert("Error", "Please select a merchant.");
      return;
    }
    if (!amount || parseFloat(amount) <= 0) {
      Alert.alert("Error", "Please enter a valid amount.");
      return;
    }

    // If receipt attached, validate receipt items
    if (attachReceipt) {
      const hasValidItem = receiptItems.some(
        (item) => item.name.trim() && parseFloat(item.price) > 0,
      );
      if (!hasValidItem) {
        Alert.alert("Error", "Please add at least one valid receipt item.");
        return;
      }
    }

    setSaving(true);
    try {
      const dateTimeStr = time
        ? `${date}T${time}:00.000Z`
        : `${date}T00:00:00.000Z`;

      let receiptId: string | undefined;

      // Create receipt first if attached
      if (attachReceipt) {
        const subtotal = calculateReceiptTotal();
        const mappedItems = receiptItems.map((item) => ({
          rawName: item.name,
          quantity: parseFloat(item.quantity) || 0,
          unitPrice: parseFloat(item.price) || 0,
          totalPrice:
            (parseFloat(item.price) || 0) * (parseFloat(item.quantity) || 0),
          discountAmount: 0,
          unitOfMeasure: item.unit,
        }));

        const receiptData: CreateReceiptDTO = {
          userId,
          merchantId: merchantId!,
          locationId: undefined, // no location field in transaction
          date: dateTimeStr,
          subtotalAmount: subtotal,
          taxAmount: 0,
          totalAmount: subtotal,
          currency: currency,
          paymentType: paymentType || undefined,
          items: mappedItems,
          imagePath: receiptFile?.uri,
        };

        const newReceipt = await createReceipt(receiptData);
        receiptId = newReceipt.id; // assuming the hook returns the created receipt
      }

      // Create transaction
      const transactionData = {
        userId,
        type,
        date: dateTimeStr,
        amount: parseFloat(amount),
        currency,
        paymentType: paymentType || undefined,
        categoryId: categoryId || undefined,
        notes: notes || undefined,
        merchantId: merchantId || undefined,
        receiptId, // link receipt if created
      };

      await createTransaction(transactionData);
      Alert.alert("Success", "Transaction added successfully!", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to save transaction.");
    } finally {
      setSaving(false);
    }
  };

  if (userLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            Add Transaction
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Type Selector */}
        <View style={styles.typeContainer}>
          {["expense", "income"].map((t) => (
            <TouchableOpacity
              key={t}
              style={[
                styles.typeButton,
                type === t
                  ? { backgroundColor: colors.accent }
                  : { backgroundColor: colors.surfaceLight },
              ]}
              onPress={() => setType(t as typeof type)}
            >
              <Text
                style={[
                  styles.typeButtonText,
                  { color: type === t ? "#fff" : colors.text },
                ]}
              >
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Receipt Attachment Toggle (only for expense) */}
        {type === "expense" && (
          <View style={styles.attachReceiptContainer}>
            <Text style={[styles.attachReceiptLabel, { color: colors.text }]}>
              Attach Receipt Details
            </Text>
            <Switch
              value={attachReceipt}
              onValueChange={setAttachReceipt}
              trackColor={{ false: colors.surfaceLight, true: colors.accent }}
              thumbColor={attachReceipt ? "#fff" : "#f4f3f4"}
            />
          </View>
        )}

        {/* Receipt Section (visible only when attachReceipt is true) */}
        {attachReceipt && type === "expense" && (
          <View>
            <FileUploadSection
              file={receiptFile}
              onFileSelected={setReceiptFile}
              onRemoveFile={() => setReceiptFile(null)}
              onPreviewPress={() => {}}
            />
            <ReceiptItemsSection
              receiptItems={receiptItems}
              onAddReceiptItem={addNewReceiptItem}
              onUpdateReceiptItem={updateReceiptItem}
              onRemoveReceiptItem={removeReceiptItem}
              originalCurrency={currency}
            />
            <View style={styles.receiptTotalContainer}>
              <Text
                style={[
                  styles.receiptTotalLabel,
                  { color: colors.textSecondary },
                ]}
              >
                Receipt Total:
              </Text>
              <Text style={[styles.receiptTotalValue, { color: colors.text }]}>
                {currency} {calculateReceiptTotal().toFixed(2)}
              </Text>
            </View>
          </View>
        )}

        {/* Transaction Info Section */}
        <View>
          <MerchantField
            merchantName={merchantName}
            merchantAddress={merchantAddress}
            onMerchantSelect={handleMerchantSelect}
          />
          <View style={styles.row}>
            <View style={styles.halfColumn}>
              <DateField date={date} onDateChange={setDate} />
            </View>
            <View style={styles.halfColumn}>
              <TimeField time={time} onTimeChange={setTime} />
            </View>
          </View>
          <View style={styles.row}>
            <View style={styles.halfColumn}>
              <CurrencyField
                currency={currency}
                onCurrencyChange={setCurrency}
                preferredCurrency={userCurrency}
              />
            </View>
            <View style={styles.halfColumn}>
              <View>
                <Text style={[styles.label, { color: colors.textSecondary }]}>
                  Amount *
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      borderColor: colors.border,
                      color: colors.text,
                      backgroundColor: attachReceipt
                        ? colors.surfaceLight
                        : "transparent",
                    },
                  ]}
                  placeholder="0.00"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="decimal-pad"
                  value={amount}
                  onChangeText={setAmount}
                  editable={!attachReceipt} // disable manual entry when receipt is attached
                />
                {attachReceipt && (
                  <Text
                    style={[
                      styles.autoCalcHint,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Auto‑calculated from items
                  </Text>
                )}
              </View>
            </View>
          </View>
          <CategoryField
            categoryId={categoryId}
            categoryName={categoryName}
            onCategorySelect={handleCategorySelect}
            label="Category"
            placeholder="Select a category"
          />
          <PaymentTypeField
            paymentType={paymentType}
            onPaymentTypeChange={setPaymentType}
          />
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Notes
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                { borderColor: colors.border, color: colors.text },
              ]}
              placeholder="Additional details..."
              placeholderTextColor={colors.textSecondary}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[
            styles.saveButton,
            { backgroundColor: colors.accent },
            saving && styles.saveButtonDisabled,
          ]}
          onPress={validateAndSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={[styles.saveButtonText, { color: "#fff" }]}>
              Save Transaction
            </Text>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  typeContainer: {
    flexDirection: "row",
    marginBottom: 20,
    borderRadius: 8,
    overflow: "hidden",
  },
  typeButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
  },
  typeButtonText: {
    fontSize: 16,
    fontWeight: "600",
  },
  attachReceiptContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  attachReceiptLabel: {
    fontSize: 16,
    fontWeight: "500",
  },
  receiptTotalContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  receiptTotalLabel: {
    fontSize: 16,
    fontWeight: "500",
  },
  receiptTotalValue: {
    fontSize: 16,
    fontWeight: "bold",
  },
  row: {
    flexDirection: "row",
    gap: 12,
    marginTop: 0,
  },
  halfColumn: {
    flex: 1,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "500",
    marginTop: 16,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  textArea: {
    minHeight: 100,
    paddingTop: 10,
  },
  autoCalcHint: {
    fontSize: 12,
    marginTop: 4,
    fontStyle: "italic",
  },
  saveButton: {
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: "center",
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 18,
    fontWeight: "bold",
  },
});
