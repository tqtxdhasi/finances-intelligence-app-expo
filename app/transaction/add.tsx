// app/transaction/add.tsx
import { useQueryClient } from "@tanstack/react-query";
import CategoryField from "@/components/add/CategoryField";
import CurrencyField from "@/components/add/CurrencyField";
import DateField from "@/components/add/DateField";
import FilePreviewModal from "@/components/add/FilePreviewModal";
import FileUploadSection, {
  openReceiptPdf,
  type ReceiptFill,
} from "@/components/add/FileUploadSection";
import MerchantField from "@/components/add/MerchantField";
import PaymentTypeField from "@/components/add/PaymentTypeField";
import ReceiptItemsSection from "@/components/add/ReceiptItemsSection";
import ReceiptPreviewButton from "@/components/add/ReceiptPreviewButton";
import ReceiptReviewSummary from "@/components/add/ReceiptReviewSummary";
import TimeField from "@/components/add/TimeField";
import { generateId } from "@/hooks/category/createCategory";
import { executeQuery } from "@/hooks/executeQuery";
import {
  prepareReceiptAttachment,
  receiptLines,
} from "@/hooks/receipt/attachReceipt";
import { createTransactionService } from "@/hooks/transaction/createTransaction";
import { useSettingsStore } from "@/stores/settingsStore";
import type {
  FormReceiptItem,
  ReceiptFile,
  ReceiptInput,
} from "@/types/receipt";
import { confirmReview, currentConnection, requireReceiptSupport } from "@/utils/receiptLab";
import { useTheme } from "@/utils/theme";
import { useFileUpload } from "@/utils/useFileUpload";
import {
  lineGrosze,
  measuredLine,
  readyLine,
  Receipt,
  reviewProblem,
} from "@/vendor/receiptlab";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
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
const validateMerchantAndLocation = async (
  merchantId: string,
  locationId?: string,
) => {
  // Check merchant
  const merchantCheck = await executeQuery(
    "SELECT id FROM merchants WHERE id = ?",
    [merchantId],
  );
  const merchantExists =
    Array.isArray(merchantCheck) && merchantCheck.length > 0;
  if (!merchantExists) {
    const now = new Date().toISOString();
    await executeQuery(
      `INSERT INTO merchants (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)`,
      [merchantId, "Unknown Merchant", now, now],
    );
  }
  if (locationId) {
    const locCheck = await executeQuery(
      "SELECT id FROM locations WHERE id = ?",
      [locationId],
    );
    const locExists = Array.isArray(locCheck) && locCheck.length > 0;
    if (!locExists) {
      const now = new Date().toISOString();
      await executeQuery(
        `INSERT INTO locations (id, merchant_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
        [locationId, merchantId, "Unknown Location", now, now],
      );
    }
  }
};
const getOrCreateDefaultCategory = async (): Promise<string> => {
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

export const createReceiptForTransaction = async (
  transactionId: string,
  data: ReceiptInput,
): Promise<Receipt> => {
  const receiptId = generateId();
  const now = new Date().toISOString();

  await validateMerchantAndLocation(data.merchantId, data.locationId);

  // Insert receipt
  const receiptQuery = `
    INSERT INTO receipts (
      id, transaction_id, merchant_id, location_id,
      subtotal_amount, tax_amount, items_count, image_path,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  await executeQuery(receiptQuery, [
    receiptId,
    transactionId,
    data.merchantId,
    data.locationId || null,
    data.subtotalAmount ?? null,
    data.taxAmount ?? 0,
    data.itemsCount ?? data.items.length,
    data.imagePath || null,
    now,
    now,
  ]);

  // Insert items (same as before)
  if (data.items.length > 0) {
    const itemValues: any[] = [];
    const placeholders: string[] = [];
    const defaultCategoryId = await getOrCreateDefaultCategory();

    for (const item of data.items) {
      const itemId = generateId();
      itemValues.push(
        itemId,
        receiptId,
        null, // product_id
        defaultCategoryId,
        item.rawName,
        item.quantity,
        item.unitPrice,
        item.totalPrice,
        item.unitOfMeasure || null,
        null, // normalized_quantity
        null, // normalized_unit
        item.discountAmount ?? 0,
      );
      placeholders.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    }

    const itemsQuery = `
      INSERT INTO receipt_items 
      (id, receipt_id, product_id, category_id, raw_name, quantity,
       unit_price, total_price, unit_of_measure, normalized_quantity,
       normalized_unit, discount_amount)
      VALUES ${placeholders.join(", ")}
    `;
    await executeQuery(itemsQuery, itemValues);
  }

  // Retrieve and return the full receipt (with transaction data)
  const getReceiptQuery = `
    SELECT 
      r.id,
      r.transaction_id,
      r.merchant_id,
      r.location_id,
      r.subtotal_amount,
      r.tax_amount,
      r.items_count,
      r.image_path,
      r.created_at,
      r.updated_at,
      t.user_id,
      t.date,
      t.amount AS total_amount,
      t.currency,
      t.payment_type
    FROM receipts r
    INNER JOIN transactions t ON r.transaction_id = t.id
    WHERE r.id = ?
  `;
  const result = await executeQuery(getReceiptQuery, [receiptId]);
  if (!result || !Array.isArray(result) || result.length === 0) {
    throw new Error("Failed to retrieve created receipt");
  }
  return result[0] as Receipt;
};
export const useCreateReceiptForTransaction = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createReceipt = useCallback(
    async (transactionId: string, data: ReceiptInput) => {
      setLoading(true);
      setError(null);
      try {
        if (!transactionId) throw new Error("Transaction ID is required");
        if (!data.merchantId) throw new Error("Merchant ID is required");
        if (!data.items || data.items.length === 0)
          throw new Error("At least one item is required");

        const receipt = await createReceiptForTransaction(transactionId, data);
        Alert.alert("Success", "Receipt attached successfully!");
        return receipt;
      } catch (err: any) {
        console.error("Failed to attach receipt:", err);
        const errorMessage = err.message || "Failed to attach receipt";
        setError(errorMessage);
        Alert.alert("Error", errorMessage);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  return { createReceipt, loading, error };
};

export default function AddTransactionScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, styles: themeStyles } = useTheme();
  const { userId, loading: userLoading } = useUser();
  const params = useLocalSearchParams<{
    attachReceipt?: string; existingId?: string; existingAmount?: string; existingCurrency?: string;
  }>();
  const existingId = params.existingId;
  const [draftId] = useState(() => generateId());
  const locked = React.useRef(false);
  const [review, setReview] = useState<ReceiptFill>();
  const [locationId, setLocationId] = useState<string>();
  const [previewVisible, setPreviewVisible] = useState(false);
  const { currency: userCurrency } = useSettingsStore();

  // Transaction form state
  const [type, setType] = useState<"expense" | "income">("expense");
  const [merchantName, setMerchantName] = useState("");
  const [merchantAddress, setMerchantAddress] = useState("");
  const [merchantId, setMerchantId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [categoryName, setCategoryName] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [chosenCurrency, setCurrency] = useState<string>();
  const currency = params.existingCurrency || chosenCurrency || userCurrency || "USD";
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [time, setTime] = useState("");
  const [paymentType, setPaymentType] = useState("");
  // A payment chosen for an earlier scan must not teach the replacement.
  const manualPayment = React.useRef<string | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const { uploadFile, isUploading } = useFileUpload();
  const [scanning, setScanning] = useState(false);
  const isSaving = saving || isUploading;

  // Receipt attachment state (only for expenses)
  const [attachReceipt, setAttachReceipt] = useState(
    !!existingId || params.attachReceipt === "1",
  );
  const withReceipt = type === "expense" && attachReceipt;
  const [receiptItems, setReceiptItems] = useState<FormReceiptItem[]>([
    {
      id: "receipt-first",
      name: "",
      quantity: "1",
      unit: "pcs",
      price: "",
    },
  ]);
  const previewedLabels = React.useRef(new Set<string>());
  const [receiptFile, setReceiptFile] = useState<ReceiptFile | null>(null);

  const viewport = React.useRef({ offset: 0, height: 0, uploadTop: 0, uploadHeight: 0, saveTop: Infinity });
  const [previewBottom, setPreviewBottom] = useState<number | null>(null);
  const updatePreviewPosition = () => {
    const { offset, height, uploadTop, uploadHeight, saveTop } = viewport.current;
    const bottom = offset + height;
    const outside = uploadTop + uploadHeight <= offset || uploadTop >= bottom;
    setPreviewBottom(height && uploadHeight && outside
      ? Math.max(16, bottom - saveTop + 12)
      : null);
  };

  const openReceiptPreview = () => {
    Keyboard.dismiss();
    if (receiptFile?.type === "application/pdf" && Platform.OS !== "ios") {
      void openReceiptPdf(receiptFile.uri).catch(() => Alert.alert("Couldn’t open PDF."));
      return;
    }
    setPreviewVisible(true);
  };

  const toggleAttachment = (enabled: boolean) => {
    setAttachReceipt(enabled);
    if (!enabled) {
      setReceiptItems([
        {
          id: "receipt-first",
          name: "",
          quantity: "1",
          unit: "pcs",
          price: "",
        },
      ]);
      setReceiptFile(null);
      setPreviewVisible(false);
      if (review) {
        if (!manualPayment.current) setPaymentType("");
        manualPayment.current = null;
        setReview(undefined);
        setCurrency(undefined);
      }
    }
  };

  const handleMerchantSelect = (merchant: {
    id: string;
    name: string;
    address: string;
    locationId?: string;
  }) => {
    setMerchantName(merchant.name);
    setMerchantAddress(merchant.address);
    setMerchantId(merchant.id);
    setLocationId(merchant.locationId);
  };

  const handleCategorySelect = (id: string, name: string) => {
    setCategoryId(id);
    setCategoryName(name);
  };

  const applyReceipt = (fill: ReceiptFill) => {
    setReview(fill);
    setReceiptItems(
      fill.items.map((item, index) => {
        const match = item.sourceLine === undefined
          ? undefined
          : fill.autofill?.productMatches?.[item.sourceLine];
        return {
          ...item,
          code: match?.code ?? item.name,
          name: match?.name ?? item.name,
          productId: match?.productId,
          suggestedProduct: match?.suggestion ? { ...match.suggestion, code: match.code } : undefined,
          suggestion: match?.productId || match?.suggestion ? undefined : item.suggestion,
          ...measuredLine(item, match?.packSize, match?.packUnit),
          check: [
            item.check,
            match?.suggestion && "Confirm product",
            match?.ambiguous && "Receipt code matches multiple products",
            match?.checkSize && "Check measured quantity",
          ].filter(Boolean).join(" · ") || undefined,
          discount: item.discount ?? "",
          id: "receiptlab-" + index,
        };
      }),
    );
    setCurrency("PLN");
    setDate(fill.date);
    setTime(fill.time);
    if (manualPayment.current === "before-scan") {
      manualPayment.current = fill.ticket?.reviewId ?? null;
    } else {
      manualPayment.current = null;
      setPaymentType(fill.autofill?.payment ?? "");
    }
    const match = fill.autofill?.merchant;
    if (match) {
      handleMerchantSelect(match);
    } else {
      setMerchantName("");
      setMerchantAddress("");
      setMerchantId(null);
      setLocationId(undefined);
    }
  };
  const addNewReceiptItem = () => {
    const newItem: FormReceiptItem = {
      ...(review ? { discount: "" } : {}),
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

  const receiptTotal = (
    receiptItems.reduce((sum, item) => sum + (lineGrosze(item) ?? 0), 0) / 100
  ).toFixed(2);
  const problem = review
    ? reviewProblem(receiptItems, review.total, review.adjustments)
    : "";

  const validateAndSave = async () => {
    if (locked.current) return;
    const fail = (message: string) => Alert.alert("Check transaction", message);
    if (!userId) return fail("User not authenticated.");
    if (!date) return fail("Select the purchase date.");
    if (withReceipt) {
      if (!merchantId) return fail("Select a merchant for the receipt.");
      if (review && currency !== "PLN")
        return fail("Imported receipts must use PLN.");
      if (problem) return fail(problem);
      if (!receiptItems.length || !receiptItems.every(readyLine))
        return fail("Check each item's name, quantity, unit and price.");
    }
    const value = withReceipt
      ? Number(receiptTotal)
      : Number(amount.replace(",", "."));
    if (!Number.isFinite(value) || value <= 0)
      return fail("Please enter a valid amount.");
    if (existingId && Math.round(value * 100) !== Math.round(Number(params.existingAmount) * 100))
      return fail("The receipt total must match the saved expense.");
    locked.current = true;
    setSaving(true);
    const leave = () => router.back();
    const ticket = withReceipt ? review?.ticket : undefined;
    let uploadFailed = false;
    const done = (message: string) =>
      Alert.alert(
        "Saved",
        message + (uploadFailed ? " The file could not be uploaded." : ""),
        [{ text: "OK", onPress: leave }],
        { cancelable: false },
      );
    const sendReview = async (transactionId: string) => {
      if (!ticket)
        return done(
          withReceipt ? "Transaction and receipt saved." : "Transaction saved.",
        );
      if (currentConnection() !== ticket.connection)
        return done(
          "Transaction and receipt saved. ReceiptLab disconnected before learning.",
        );
      try {
        await confirmReview(
          ticket,
          merchantName,
          receiptTotal,
          receiptItems,
          transactionId,
          manualPayment.current === ticket.reviewId,
        );
        done("Transaction, receipt and review saved.");
      } catch {
        Alert.alert(
          "Transaction and receipt saved",
          "ReceiptLab did not acknowledge the review. Retry sends only the review.",
          [
            { text: "Close", onPress: leave },
            {
              text: "Retry review",
              onPress: () => {
                void sendReview(transactionId);
              },
            },
          ],
          { cancelable: false },
        );
      }
    };
    try {
      if (withReceipt) await requireReceiptSupport();
      // A response can be lost after SQLite commits. Reconcile before resending.
      const [prior] = await executeQuery(
        `SELECT t.id, r.id AS receipt_id FROM transactions t
         LEFT JOIN receipts r ON r.transaction_id=t.id WHERE t.id=? AND t.user_id=?`,
        [existingId || draftId, userId],
      );
      if (prior && (!existingId || prior.receipt_id)) {
        void queryClient.invalidateQueries({ queryKey: ["transaction", prior.id] });
        return done(prior.receipt_id ? "This expense already has a receipt." : "Transaction already saved.");
      }
      let attach:
        | Awaited<ReturnType<typeof prepareReceiptAttachment>>
        | undefined;
      if (withReceipt && merchantId) {
        let imagePath: string | undefined;
        if (receiptFile) {
          try {
            imagePath =
              (await uploadFile(receiptFile, "receipts")) ?? undefined;
          } catch {
            uploadFailed = true;
          }
        }
        attach = await prepareReceiptAttachment({
          merchantId,
          locationId,
          subtotalAmount: value,
          taxAmount: 0,
          imagePath,
          items: receiptLines(receiptItems),
        });
      }
      const transactionId = existingId || draftId;
      if (existingId) {
        if (!attach) throw Error("Choose a receipt to attach.");
        const [expense] = await executeQuery(
          "SELECT user_id, type, currency, amount FROM transactions WHERE id=?",
          [existingId],
        );
        if (!expense || expense.user_id !== userId || expense.type !== "expense" ||
            expense.currency !== currency || Math.round(expense.amount * 100) !== Math.round(value * 100))
          throw Error("The saved expense changed. Reopen it and check the amount and currency.");
        await attach(existingId);
      } else {
        await createTransactionService({
          userId, type, date: date + "T" + (time || "00:00") + ":00.000Z",
          amount: value, currency, paymentType: paymentType || undefined,
          categoryId: categoryId || undefined, notes: notes || undefined,
        }, attach, draftId);
      }
      if (attach) {
        void queryClient.invalidateQueries({ queryKey: ["products"] });
        void queryClient.invalidateQueries({ queryKey: ["transaction", transactionId] });
      }
      await sendReview(transactionId);
    } catch (error) {
      locked.current = false;
      setSaving(false);
      Alert.alert(
        "Save failed",
        error instanceof Error ? error.message : "Failed to save transaction.",
      );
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
      <View style={styles.container}>
      <ScrollView
        onLayout={({ nativeEvent }) => {
          viewport.current.height = nativeEvent.layout.height;
          updatePreviewPosition();
        }}
        onScroll={({ nativeEvent }) => {
          viewport.current.offset = nativeEvent.contentOffset.y;
          updatePreviewPosition();
        }}
        scrollEventThrottle={16}
        pointerEvents={isSaving || scanning ? "none" : "auto"}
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
            {existingId ? "Attach receipt" : "Add Transaction"}
          </Text>
          <View style={{ width: 40 }} />
        </View>

        {existingId ? (
          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Saved expense · {currency} {Number(params.existingAmount).toFixed(2)}
          </Text>
        ) : <>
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
              onPress={() => {
                if (t === "income" && attachReceipt) toggleAttachment(false);
                setType(t as typeof type);
              }}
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
              onValueChange={toggleAttachment}
              trackColor={{ false: colors.surfaceLight, true: colors.accent }}
              thumbColor={attachReceipt ? "#fff" : "#f4f3f4"}
            />
          </View>
        )}

        </>}
        {/* Receipt Section (visible only when attachReceipt is true) */}
        {withReceipt && (
          <>
            <View onLayout={({ nativeEvent: { layout } }) => {
              viewport.current.uploadTop = layout.y;
              viewport.current.uploadHeight = layout.height;
              updatePreviewPosition();
            }}>
            <FileUploadSection
              file={receiptFile}
              scan={{
                busy: scanning,
                setBusy: setScanning,
                apply: applyReceipt,
                hasItems:
                  !!review ||
                  receiptItems.length > 1 ||
                  receiptItems.some(
                    (item) =>
                      !!(
                        item.name.trim() ||
                        item.price ||
                        item.discount ||
                        item.quantity !== "1" ||
                        item.unit !== "pcs"
                      ),
                  ),
              }}
              isUploading={isUploading}
              onFileSelected={setReceiptFile}
              onRemoveFile={() => setReceiptFile(null)}
              onPreviewPress={openReceiptPreview}
            />
            </View>
            <FilePreviewModal
              visible={previewVisible}
              file={receiptFile}
              onClose={() => setPreviewVisible(false)}
            />
            {review && (
              <ReceiptReviewSummary
                review={review}
                setReview={setReview}
                date={date}
                problem={problem}
              />
            )}
            <ReceiptItemsSection
              key={review?.ticket?.reviewId ?? "manual"}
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
                {currency} {receiptTotal}
              </Text>
            </View>
          </>
        )}

        {/* Transaction Info Section */}
        <View>
          <MerchantField
            merchantId={merchantId ?? undefined}
            locationId={locationId}
            scan={withReceipt ? review : undefined}
            merchantName={merchantName}
            merchantAddress={merchantAddress}
            onMerchantSelect={handleMerchantSelect}
          />
          {!existingId && <>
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
                      backgroundColor: withReceipt
                        ? colors.surfaceLight
                        : "transparent",
                    },
                  ]}
                  placeholder="0.00"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="decimal-pad"
                  value={withReceipt ? receiptTotal : amount}
                  onChangeText={setAmount}
                  editable={!withReceipt}
                />
                {withReceipt && (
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
            onPaymentTypeChange={(value) => {
              manualPayment.current = review?.ticket?.reviewId ?? "before-scan";
              setPaymentType(value);
            }}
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
          </>}
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[
            styles.saveButton,
            { backgroundColor: colors.accent },
            (isSaving || scanning) && styles.saveButtonDisabled,
          ]}
          onLayout={({ nativeEvent: { layout } }) => {
            viewport.current.saveTop = layout.y;
            updatePreviewPosition();
          }}
          onPress={validateAndSave}
          disabled={isSaving || scanning}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={[styles.saveButtonText, { color: "#fff" }]}>
              {existingId ? "Attach receipt" : "Save Transaction"}
            </Text>
          )}
        </TouchableOpacity>

        <View style={{ height: 40 }} />
      </ScrollView>
      {withReceipt && receiptFile && (
        <ReceiptPreviewButton
          key={receiptFile.uri}
          receiptUri={receiptFile.uri}
          shownLabels={previewedLabels.current}
          bottom={previewVisible || scanning || isSaving || isUploading ? null : previewBottom}
          color={colors.accent}
          onPress={openReceiptPreview}
        />
      )}
      </View>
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
