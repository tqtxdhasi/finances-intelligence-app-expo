// app/transaction/add.tsx
import CategoryField from "@/components/add/CategoryField";
import CurrencyField from "@/components/add/CurrencyField";
import DateField from "@/components/add/DateField";
import MerchantField from "@/components/add/MerchantField";
import PaymentTypeField from "@/components/add/PaymentTypeField";
import TimeField from "@/components/add/TimeField";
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
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useUser } from "../../hooks/useUser";

export default function AddTransactionScreen() {
  const router = useRouter();
  const { colors, styles: themeStyles } = useTheme();
  const { userId, loading: userLoading } = useUser();
const { createTransaction } = useCreateTransaction();  const { currency: userCurrency } = useSettingsStore();

  // Form state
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

  React.useEffect(() => {
    setCurrency(userCurrency || "USD");
  }, [userCurrency]);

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

  const validateAndSave = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      Alert.alert("Error", "Please enter a valid amount.");
      return;
    }
    if (!userId) {
      Alert.alert("Error", "User not authenticated.");
      return;
    }

    setSaving(true);
    try {
      const dateTimeStr = time
        ? `${date}T${time}:00.000Z`
        : `${date}T00:00:00.000Z`;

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

        {/* Info Section */}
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
                    { borderColor: colors.border, color: colors.text },
                  ]}
                  placeholder="0.00"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="decimal-pad"
                  value={amount}
                  onChangeText={setAmount}
                />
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

// Styles remain unchanged – same as before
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
    marginBottom: 6,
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
