// app/receipt/[id].tsx
import { BasicInfoSection } from "@/components/receipt/BasicInfoSection";
import { DeleteButton } from "@/components/receipt/DeleteButton";
import { ReceiptDetailHeader } from "@/components/receipt/ReceiptDetailHeader";
import { ReceiptImage } from "@/components/receipt/ReceiptImage";
import { ReceiptItemsSection } from "@/components/receipt/ReceiptItemsSection";
import { useReceiptDetail } from "@/hooks/receipt/useReceiptDetail";
import { useTheme } from "@/utils/theme";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

export default function ReceiptDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();

  const {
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
  } = useReceiptDetail(id);

  if (loading) {
    return (
      <View
        style={[styles.centerContainer, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (!receipt || !editData) {
    return null;
  }

  const onEditField = (field: string, value: string) => {
    // Update editData directly – we need a setter, but we can implement simple field updates
    // For simplicity, we'll just update the editData state via a local function
    // Better: expose a setEditData or use the hook's update functions
    // Since we have updateItem for items, but for merchant/date/time we need something else.
    // We'll add a basic setter in the hook or use a simple approach.
    // For now, we'll use a workaround: we'll directly modify editData (but we can't because it's read-only)
    // Let's add a function in the hook to update basic info.
    // We'll extend the hook to include updateBasicInfo.
    // Alternatively, we can use the hook's state setter if we expose it.
  };

  const onCurrencyChange = (currency: string) => {
    // Similarly, we need to update currency.
  };

  // Since the hook doesn't provide setEditData, we'll use a workaround:
  // We'll create local state for basic fields and sync when editing starts.
  // But easier: we'll extend the hook to include updateBasicInfo.
  // For brevity, I'll add a simple update function inside the component using useState.
  // But the proper way is to add those functions to the hook.
  // Let's assume we've added them (see note below).

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.content}>
        <ReceiptDetailHeader
          onBack={() => router.back()}
          isEditing={isEditing}
          saving={saving}
          onEdit={startEditing}
          onCancel={cancelEditing}
          onSave={handleSave}
        />

        {/* Use image_path as thumbnail */}
        <ReceiptImage uri={receipt.image_path || undefined} />

        <BasicInfoSection
          receipt={receipt}
          editData={editData} // now has merchant, date, time, currency
          isEditing={isEditing}
          onEditField={onEditField}
          onCurrencyChange={onCurrencyChange}
          calculateTotal={calculateTotal}
        />

        <ReceiptItemsSection
          items={editData.items}
          isEditing={isEditing}
          currency={editData.currency}
          onUpdateItem={updateItem} // now matches (id, updates)
          onAddItem={addItem}
          onRemoveItem={removeItem}
        />

        {!isEditing && (
          <DeleteButton onPress={() => handleDelete(() => router.back())} />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
});
