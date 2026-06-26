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

// SectionList expects sections to have a 'data' array field
interface TransactionSection {
  date: string;
  totalAmount: number;
  data: Transaction[];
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

      try {
        const response = await getAllTransactions({ page: pageNum, limit: 20 });

        setTransactions((prev) =>
          isRefresh
            ? response.transactions
            : [...prev, ...response.transactions],
        );
        setHasMore(response.hasMore);
        setPage(pageNum);
      } catch (error) {
        console.error("Failed to load transactions:", error);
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
    loadTransactions(1, true);
  }, [loadTransactions]);

  // --- UI Memoization mapped into SectionList Format ---
  const sections = useMemo(() => {
    const groups: Record<string, TransactionSection> = {};

    transactions.forEach((txn) => {
      const date = txn.date.split("T")[0];
      if (!groups[date]) {
        groups[date] = { date, totalAmount: 0, data: [] };
      }
      groups[date].data.push(txn);
      groups[date].totalAmount += txn.amount;
    });

    return Object.values(groups).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  }, [transactions]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        title="Transactions"
        onAddTransactionPress={() => router.push("/transaction/add")}
      />

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id} // Extracts id directly from Transaction
        contentContainerStyle={styles.listContainer}
        onEndReached={() => {
          if (!loading && hasMore) {
            loadTransactions(page + 1, false);
          }
        }}
        onEndReachedThreshold={0.2}
        onRefresh={() => loadTransactions(1, true)}
        refreshing={refreshing}
        renderSectionHeader={({ section: { date, totalAmount } }) => (
          <TimelineHeader date={date} totalAmount={totalAmount} />
        )}
        renderItem={({ item }) => (
          <TransactionItem transaction={item} viewMode="list" />
        )}
        ListFooterComponent={
          loading ? (
            <ActivityIndicator
              size="large"
              color={colors.accent}
              style={{ marginVertical: 10 }}
            />
          ) : null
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
          ) : null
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
