// app/transaction/[id].tsx
import { useDeleteTransaction } from "@/hooks/transaction/deleteTransactionById";
import { useTransactionById } from "@/hooks/transaction/getTransactionById";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { data: transaction, isLoading, error } = useTransactionById(id);
  const { mutate: deleteTransaction, isPending: isDeleting } =
    useDeleteTransaction();

  const handleDelete = () => {
    Alert.alert(
      "Delete Transaction",
      `Are you sure you want to delete this transaction? This will also remove any associated receipt.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteTransaction(id, {
              onSuccess: () => {
                Alert.alert("Success", "Transaction deleted successfully");
                router.back();
              },
              onError: (error: any) => {
                Alert.alert(
                  "Error",
                  error.message || "Failed to delete transaction",
                );
              },
            });
          },
        },
      ],
    );
  };

  if (isLoading) {
    return (
      <View
        style={[styles.centerContainer, { backgroundColor: colors.background }]}
      >
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (error || !transaction) {
    return (
      <View
        style={[styles.centerContainer, { backgroundColor: colors.background }]}
      >
        <Text style={{ color: colors.text }}>Transaction not found</Text>
        <TouchableOpacity
          onPress={() => router.back()}
          style={{ marginTop: 16 }}
        >
          <Text style={{ color: colors.accent }}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatTime = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency,
    }).format(amount);
  };

  const isExpense = transaction.type === "expense";

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header with delete button */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>
          Transaction Details
        </Text>
        <TouchableOpacity onPress={handleDelete} disabled={isDeleting}>
          {isDeleting ? (
            <ActivityIndicator size="small" color={colors.error} />
          ) : (
            <Ionicons name="trash-outline" size={24} color={colors.error} />
          )}
        </TouchableOpacity>
      </View>

      {/* Main Card */}
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        {/* Type & Amount */}
        <View style={styles.amountRow}>
          <View
            style={[
              styles.typeBadge,
              {
                backgroundColor: isExpense
                  ? colors.error + "20"
                  : colors.success + "20",
              },
            ]}
          >
            <Ionicons
              name={isExpense ? "arrow-down" : "arrow-up"}
              size={16}
              color={isExpense ? colors.error : colors.success}
            />
            <Text
              style={[
                styles.typeText,
                { color: isExpense ? colors.error : colors.success },
              ]}
            >
              {isExpense ? "Expense" : "Income"}
            </Text>
          </View>
          <Text style={[styles.amount, { color: colors.text }]}>
            {formatCurrency(transaction.amount, transaction.currency)}
          </Text>
        </View>

        {/* Merchant */}
        {transaction.merchant_name && (
          <View style={styles.detailRow}>
            <Ionicons
              name="storefront-outline"
              size={20}
              color={colors.textSecondary}
            />
            <Text style={[styles.detailText, { color: colors.text }]}>
              {transaction.merchant_name}
            </Text>
          </View>
        )}

        {/* Receipt image thumbnail */}
        {transaction.receipt_image && (
          <View style={styles.imageContainer}>
            <Image
              source={{ uri: transaction.receipt_image }}
              style={styles.receiptImage}
              resizeMode="cover"
            />
          </View>
        )}

        {/* Date & Time */}
        <View style={styles.detailRow}>
          <Ionicons
            name="calendar-outline"
            size={20}
            color={colors.textSecondary}
          />
          <Text style={[styles.detailText, { color: colors.text }]}>
            {formatDate(transaction.date)} at {formatTime(transaction.date)}
          </Text>
        </View>

        {/* Category */}
        {transaction.category_name && (
          <View style={styles.detailRow}>
            <Ionicons
              name="pricetag-outline"
              size={20}
              color={colors.textSecondary}
            />
            <Text style={[styles.detailText, { color: colors.text }]}>
              {transaction.category_name}
            </Text>
          </View>
        )}

        {/* Payment Type */}
        {transaction.payment_type && (
          <View style={styles.detailRow}>
            <Ionicons
              name="card-outline"
              size={20}
              color={colors.textSecondary}
            />
            <Text style={[styles.detailText, { color: colors.text }]}>
              {transaction.payment_type}
            </Text>
          </View>
        )}

        {/* Notes */}
        {transaction.notes && (
          <View style={styles.detailRow}>
            <Ionicons
              name="document-text-outline"
              size={20}
              color={colors.textSecondary}
            />
            <Text style={[styles.detailText, { color: colors.text }]}>
              {transaction.notes}
            </Text>
          </View>
        )}

        {/* Timestamps */}
        <View style={styles.metaContainer}>
          <Text style={[styles.metaText, { color: colors.textSecondary }]}>
            Created: {new Date(transaction.created_at).toLocaleString()}
          </Text>
          {transaction.updated_at !== transaction.created_at && (
            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
              Updated: {new Date(transaction.updated_at).toLocaleString()}
            </Text>
          )}
        </View>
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "bold",
  },
  card: {
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  amountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  typeBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  typeText: {
    fontSize: 14,
    fontWeight: "600",
  },
  amount: {
    fontSize: 24,
    fontWeight: "bold",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    gap: 12,
  },
  detailText: {
    fontSize: 16,
    flex: 1,
  },
  imageContainer: {
    marginVertical: 12,
    borderRadius: 8,
    overflow: "hidden",
  },
  receiptImage: {
    width: "100%",
    height: 200,
    borderRadius: 8,
  },
  metaContainer: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  metaText: {
    fontSize: 12,
    marginTop: 4,
  },
});
