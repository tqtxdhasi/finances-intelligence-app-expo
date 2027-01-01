// app/screens/TransactionsScreen.tsx
import { useRouter } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  SectionList,
  StyleSheet,
  View,
} from "react-native";

import { EmptyState } from "@/components/data/EmptyState";
import TransactionItem from "@/components/TransactionItem";
import { useTheme } from "@/utils/theme";
import Header from "../../components/Header";
import TimelineHeader from "../../components/TimelineHeader";

import { getAllTransactions } from "@/hooks/transaction/getAllTransactions";
import { Transaction } from "@/types/transaction";

interface TransactionSection {
  date: string;
  totalAmount: number;
  data: Transaction[];
  currency: string;
}

export default function TransactionsScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  // --- State ---
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const isFetching = useRef(false);

  // --- Fetch Logic ---
  const loadTransactions = useCallback(
    async (pageNum: number, isRefresh: boolean) => {
      if (isFetching.current) return;
      isFetching.current = true;

      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      console.log(
        `📥 Loading transactions page ${pageNum} (refresh: ${isRefresh})`,
      );

      try {
        const response = await getAllTransactions({ page: pageNum, limit: 20 });

        console.log("📦 Transactions response:", {
          count: response.transactions.length,
          total: response.total,
          hasMore: response.hasMore,
          page: response.page,
          limit: response.limit,
          firstTransaction: response.transactions[0]?.id || "none",
          lastTransaction:
            response.transactions[response.transactions.length - 1]?.id ||
            "none",
        });

        // Log the first transaction in detail
        if (response.transactions.length > 0) {
          console.log("🔍 First transaction:", response.transactions[0]);
        }

        setTransactions((prev) => {
          const updated = isRefresh
            ? response.transactions
            : [...prev, ...response.transactions];
          console.log(`📊 Updated transactions list: ${updated.length} items`);
          return updated;
        });
        setHasMore(response.hasMore);
        setPage(pageNum);
      } catch (error) {
        console.error("❌ Failed to load transactions:", error);
        Alert.alert("Error", "Failed to load transactions");
      } finally {
        isFetching.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  // Initial load
  useEffect(() => {
    console.log("🔄 Initial load of transactions");
    loadTransactions(1, true);
  }, [loadTransactions]);

  // --- UI Memoization mapped into SectionList Format ---
  const sections = useMemo(() => {
    console.log(
      `🧩 Building sections from ${transactions.length} transactions`,
    );

    const groups: Record<string, TransactionSection> = {};

    transactions.forEach((txn) => {
      const date = txn.date.split("T")[0];
      if (!groups[date]) {
        groups[date] = {
          date,
          totalAmount: 0,
          data: [],
          currency: txn.currency, // set from first transaction
        };
      } else {
        // Check if this transaction's currency differs from the section's
        if (groups[date].currency && groups[date].currency !== txn.currency) {
          // If mixed, set currency to undefined (or a special marker)
          groups[date].currency = "?";
        }
      }
      groups[date].data.push(txn);
      groups[date].totalAmount += txn.amount;
    });

    const sectionArray = Object.values(groups).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    console.log(
      `📅 Generated ${sectionArray.length} sections:`,
      sectionArray.map((s) => ({
        date: s.date,
        count: s.data.length,
        total: s.totalAmount,
        currency: s.currency || "mixed",
      })),
    );

    return sectionArray;
  }, [transactions]);

  // Log when sections change
  useEffect(() => {
    console.log(`🔄 Sections updated: ${sections.length} groups`);
    if (sections.length > 0) {
      console.log(
        "📊 Sections sample:",
        sections.slice(0, 2).map((s) => ({
          date: s.date,
          items: s.data.length,
          total: s.totalAmount,
        })),
      );
    }
  }, [sections]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        title="Transactions"
        onAddTransactionPress={() => router.push("/transaction/add")}
      />

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContainer}
        onEndReached={() => {
          if (!loading && hasMore) {
            console.log(`📥 End reached, loading page ${page + 1}`);
            loadTransactions(page + 1, false);
          }
        }}
        onEndReachedThreshold={0.2}
        onRefresh={() => loadTransactions(1, true)}
        refreshing={refreshing}
        renderSectionHeader={({ section }) => {
          // section now has currency
          return (
            <TimelineHeader
              date={section.date}
              totalAmount={section.totalAmount}
              currency={section.currency} // pass the actual currency
            />
          );
        }}
        renderItem={({ item, index, section }) => {
          console.log(
            `🪙 Rendering item ${index} in section ${section.date}:`,
            {
              id: item.id,
              merchant: item.merchant,
              amount: item.amount,
              type: item.type,
            },
          );
          return <TransactionItem transaction={item} viewMode="list" />;
        }}
        ListFooterComponent={
          loading ? (
            <ActivityIndicator
              size="large"
              color={colors.accent}
              style={{ marginVertical: 10 }}
            />
          ) : undefined
        }
        ListEmptyComponent={
          !loading ? (
            <EmptyState
              icon="receipt-outline"
              title="✨ No transactions yet"
              subtitle="Start tracking your finances by adding your first transaction."
              buttonText="+ Add New Transaction"
              onPress={() => router.push("/transaction/add")}
            />
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContainer: {
    paddingBottom: 20,
    flexGrow: 1,
  },
});
