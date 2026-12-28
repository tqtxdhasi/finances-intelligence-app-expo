// hooks/useRecentTransactions.ts
import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import type { Transaction } from "../../types/transaction";

import { getAllTransactions } from "./getAllTransactions";

export { useRecentReceipts } from "../receipt/useRecentReceipts";

export const useRecentTransactions = (limit: number = 5) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);

  const loadRecent = useCallback(
    async (pageNum: number = 1, isRefresh: boolean = false) => {
      if (loading && !isRefresh) return;

      setLoading(true);
      try {
        const response = await getAllTransactions({
          page: pageNum,
          limit,
          sortBy: "date",
          sortOrder: "DESC",
        });

        if (isRefresh) {
          setTransactions(response.transactions);
          setPage(1);
        } else {
          setTransactions((prev) => [...prev, ...response.transactions]);
          setPage(pageNum);
        }

        setHasMore(response.hasMore);
      } catch (error) {
        console.error("Failed to load recent transactions:", error);
        Alert.alert("Error", "Failed to load recent transactions");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [limit, loading],
  );

  const refresh = useCallback(() => {
    setRefreshing(true);
    loadRecent(1, true);
  }, [loadRecent]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) {
      loadRecent(page + 1);
    }
  }, [loading, hasMore, page, loadRecent]);

  useEffect(() => {
    loadRecent(1, true);
  }, []);

  return {
    transactions,
    loading,
    refreshing,
    hasMore,
    loadMore,
    refresh,
  };
};
