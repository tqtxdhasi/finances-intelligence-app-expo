// components/TransactionItem.tsx
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { Transaction } from "@/types/transaction";

const { width } = Dimensions.get("window");
const CARD_WIDTH = width / 2 - 20;

interface TransactionItemProps {
  transaction: Transaction;
  viewMode: "list" | "grid";
  onPress?: () => void;
}

const formatDateTime = (dateTimeString: string) => {
  const date = new Date(dateTimeString);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const inputDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );

  let dateStr = "";
  if (inputDate.getTime() === today.getTime()) {
    dateStr = "Today";
  } else if (inputDate.getTime() === yesterday.getTime()) {
    dateStr = "Yesterday";
  } else {
    dateStr = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  }

  const timeStr = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  return `${dateStr} at ${timeStr}`;
};

const TransactionItem: React.FC<TransactionItemProps> = ({
  transaction,
  viewMode,
  onPress,
}) => {
  const router = useRouter();
  const { colors } = useTheme();

  const handlePress = () => {
    if (onPress) {
      onPress();
    } else {
      router.push(`/transaction/${transaction.id}` as any);
    }
  };

  const displayName =
    transaction.merchant || transaction.category_id || transaction.type;

  const isExpense = transaction.type === "expense";
  const isIncome = transaction.type === "income";
  const amountColor = isExpense
    ? colors.error || "red"
    : colors.success || "green";
  const amountSign = isExpense ? "-" : isIncome ? "+" : "";

  const getTypeIcon = () => {
    switch (transaction.type) {
      case "expense":
        return "arrow-down-circle-outline";
      case "income":
        return "arrow-up-circle-outline";
      default:
        return "receipt-outline";
    }
  };

  const iconColor = isExpense
    ? colors.error
    : isIncome
      ? colors.success
      : colors.textSecondary;

  // Always render the icon placeholder (no thumbnail)
  const renderIcon = () => {
    const iconSize = viewMode === "list" ? 30 : 50;
    const containerStyle =
      viewMode === "list" ? styles.iconContainer : styles.gridIconContainer;
    return (
      <View style={[containerStyle, { backgroundColor: colors.surface }]}>
        <Ionicons name={getTypeIcon()} size={iconSize} color={iconColor} />
      </View>
    );
  };

  if (viewMode === "list") {
    return (
      <TouchableOpacity
        style={[styles.listItem, { backgroundColor: colors.surface }]}
        onPress={handlePress}
      >
        {renderIcon()}
        <View style={styles.listContent}>
          <Text style={[styles.merchant, { color: colors.text }]}>
            {displayName}
          </Text>
          <Text style={[styles.date, { color: colors.textSecondary }]}>
            {formatDateTime(transaction.date)}
          </Text>
          <Text style={[styles.total, { color: amountColor }]}>
            {amountSign}
            {transaction.amount.toFixed(2)} {transaction.currency}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }

  // Grid view
  return (
    <TouchableOpacity
      style={[styles.gridItem, { backgroundColor: colors.surface }]}
      onPress={handlePress}
    >
      {renderIcon()}
      <Text style={[styles.gridMerchant, { color: colors.text }]}>
        {displayName}
      </Text>
      <Text style={[styles.date, { color: colors.textSecondary }]}>
        {formatDateTime(transaction.date)}
      </Text>
      <Text style={[styles.gridTotal, { color: amountColor }]}>
        {amountSign}
        {transaction.amount.toFixed(2)} {transaction.currency}
      </Text>
    </TouchableOpacity>
  );
};

export default TransactionItem;

const styles = StyleSheet.create({
  listItem: {
    flexDirection: "row",
    borderRadius: 12,
    marginBottom: 12,
    padding: 12,
    alignItems: "center",
    marginHorizontal: 16,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  listContent: {
    flex: 1,
  },
  merchant: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 4,
  },
  date: {
    fontSize: 14,
    marginBottom: 4,
  },
  total: {
    fontSize: 16,
    fontWeight: "bold",
  },
  gridItem: {
    width: CARD_WIDTH,
    borderRadius: 12,
    alignItems: "center",
    padding: 12,
    margin: 8,
  },
  gridIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 8,
    marginBottom: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  gridMerchant: {
    fontSize: 16,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 4,
  },
  gridTotal: {
    fontSize: 14,
  },
});
