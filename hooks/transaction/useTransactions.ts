// hooks/useTransactions.ts
import { useCallback, useEffect, useReducer, useRef } from "react";
import { Alert } from "react-native";

import {
  CreateTransactionDTO,
  Transaction,
  UpdateTransactionDTO,
} from "@/types/transaction";
import { deleteTransactionById } from "./deleteTransactionById";
import { createTransactionService } from "./createTransaction";
import {
  getAllTransactions,
  type TransactionQueryParams as QueryParams,
} from "./getAllTransactions";
import { updateTransactionById } from "./updateTransactionById";

// --- Types ---
type State = {
  transactions: Transaction[];
  loading: boolean;
  refreshing: boolean;
  total: number;
  page: number;
  hasMore: boolean;
  params: QueryParams;
};

type Action =
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_REFRESHING"; payload: boolean }
  | {
      type: "SET_TRANSACTIONS";
      payload: {
        transactions: Transaction[];
        total: number;
        hasMore: boolean;
        isRefresh: boolean;
        page: number;
      };
    }
  | {
      type: "SET_PARAMS";
      payload: QueryParams | ((prev: QueryParams) => QueryParams);
    };

const initialState: State = {
  transactions: [],
  loading: false,
  refreshing: false,
  total: 0,
  page: 1,
  hasMore: true,
  params: {},
};

// --- Reducer ---
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, loading: action.payload };
    case "SET_REFRESHING":
      return { ...state, refreshing: action.payload };
    case "SET_TRANSACTIONS": {
      const { transactions, total, hasMore, isRefresh, page } = action.payload;
      return {
        ...state,
        transactions: isRefresh
          ? transactions
          : [...state.transactions, ...transactions],
        total,
        hasMore,
        page,
        loading: false,
        refreshing: false,
      };
    }
    case "SET_PARAMS": {
      const newParams =
        typeof action.payload === "function"
          ? action.payload(state.params)
          : action.payload;
      return {
        ...state,
        params: newParams,
        page: 1,
        hasMore: true,
        transactions: [], // clear when filters change
      };
    }
    default:
      return state;
  }
}

// --- Hook ---
export const useTransactionsD1 = (initialParams: QueryParams = {}) => {
  const [state, dispatch] = useReducer(reducer, {
    ...initialState,
    params: initialParams,
  });
  const { transactions, loading, refreshing, total, page, hasMore, params } =
    state;

  const isFetching = useRef(false);
  const isMounted = useRef(true);

  // Load transactions – stable as long as `params` doesn't change
  const loadTransactions = useCallback(
    async (pageNum: number, isRefresh: boolean) => {
      if (isFetching.current) return;
      isFetching.current = true;

      if (!isRefresh) {
        dispatch({ type: "SET_LOADING", payload: true });
      } else {
        dispatch({ type: "SET_REFRESHING", payload: true });
      }

      try {
        const response = await getAllTransactions({
          ...params,
          page: pageNum,
          limit: 20,
        });

        if (isMounted.current) {
          dispatch({
            type: "SET_TRANSACTIONS",
            payload: {
              transactions: response.transactions,
              total: response.total,
              hasMore: response.hasMore,
              isRefresh,
              page: pageNum,
            },
          });
        }
      } catch (error) {
        console.error("Failed to load transactions:", error);
        if (isMounted.current) {
          Alert.alert("Error", "Failed to load transactions");
          dispatch({ type: "SET_LOADING", payload: false });
          dispatch({ type: "SET_REFRESHING", payload: false });
        }
      } finally {
        isFetching.current = false;
      }
    },
    [params], // Only re‑create when filter parameters change
  );

  // Initial load or filter change
  useEffect(() => {
    loadTransactions(1, true);
  }, [params, loadTransactions]);

  // Cleanup
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const refresh = useCallback(() => {
    if (!isFetching.current) {
      loadTransactions(1, true);
    }
  }, [loadTransactions]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore && !isFetching.current) {
      loadTransactions(page + 1, false);
    }
  }, [loading, hasMore, page, loadTransactions]);

  const createTransaction = useCallback(
    async (data: CreateTransactionDTO) => {
      dispatch({ type: "SET_LOADING", payload: true });
      try {
        const newTransaction = await createTransactionService(data);
        await refresh();
        Alert.alert("Success", "Transaction created successfully");
        return newTransaction;
      } catch (error) {
        console.error("Failed to create transaction:", error);
        Alert.alert("Error", "Failed to create transaction");
        throw error;
      } finally {
        dispatch({ type: "SET_LOADING", payload: false });
      }
    },
    [refresh],
  );

  const updateTransaction = useCallback(
    async (id: string, data: UpdateTransactionDTO) => {
      dispatch({ type: "SET_LOADING", payload: true });
      try {
        const updatedTransaction = await updateTransactionById(id, data);
        // Optimistic update
        dispatch({
          type: "SET_TRANSACTIONS",
          payload: {
            transactions: transactions.map((t) =>
              t.id === id ? updatedTransaction : t,
            ),
            total,
            hasMore,
            isRefresh: true,
            page,
          },
        });
        Alert.alert("Success", "Transaction updated successfully");
        return updatedTransaction;
      } catch (error) {
        console.error("Failed to update transaction:", error);
        Alert.alert("Error", "Failed to update transaction");
        throw error;
      } finally {
        dispatch({ type: "SET_LOADING", payload: false });
      }
    },
    [transactions, total, hasMore, page],
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      dispatch({ type: "SET_LOADING", payload: true });
      try {
        await deleteTransactionById(id);
        dispatch({
          type: "SET_TRANSACTIONS",
          payload: {
            transactions: transactions.filter((t) => t.id !== id),
            total: total - 1,
            hasMore,
            isRefresh: true,
            page,
          },
        });
        Alert.alert("Success", "Transaction deleted successfully");
      } catch (error) {
        console.error("Failed to delete transaction:", error);
        Alert.alert("Error", "Failed to delete transaction");
        throw error;
      } finally {
        dispatch({ type: "SET_LOADING", payload: false });
      }
    },
    [transactions, total, hasMore, page],
  );

  // Stable updateFilters – never changes reference
  const updateFilters = useCallback((newParams: Partial<QueryParams>) => {
    dispatch({
      type: "SET_PARAMS",
      payload: (prev: QueryParams) => ({ ...prev, ...newParams }),
    });
  }, []);

  return {
    transactions,
    loading,
    refreshing,
    total,
    hasMore,
    loadMore,
    refresh,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    updateFilters,
    params,
  };
};
