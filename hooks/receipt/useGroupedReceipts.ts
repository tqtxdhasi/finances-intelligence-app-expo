// hooks/receipt/useGroupedReceipts.ts
import { useMemo } from "react";
import { QueryParams, Receipt } from "../../types/receipt";
import { useReceiptsD1 } from "./useReceipts";

// Extended receipt that includes fields from the joined transaction
type ExtendedReceipt = Receipt & {
  date: string; // from transaction
  total: number; // from transaction.amount (aliased as total_amount)
  currency?: string;
  merchant_name?: string;
};

interface GroupedReceipt {
  date: string;
  receipts: ExtendedReceipt[];
  totalAmount: number;
}

export const useGroupedReceipts = (initialParams: QueryParams = {}) => {
  const {
    receipts,
    loading,
    refreshing,
    total,
    hasMore,
    loadMore,
    refresh,
    updateFilters,
    params,
  } = useReceiptsD1(initialParams);

  // Cast to extended type – these fields are actually returned by getAllReceipts
  const extendedReceipts = receipts as ExtendedReceipt[];

  const groupedReceipts = useMemo(() => {
    const groups: Record<string, GroupedReceipt> = {};

    extendedReceipts.forEach((receipt) => {
      const date = receipt.date.split("T")[0]; // YYYY-MM-DD
      if (!groups[date]) {
        groups[date] = {
          date,
          receipts: [],
          totalAmount: 0,
        };
      }
      groups[date].receipts.push(receipt);
      groups[date].totalAmount += receipt.total;
    });

    // Newest first
    return Object.values(groups).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  }, [extendedReceipts]);

  return {
    groupedReceipts,
    loading,
    refreshing,
    total,
    hasMore,
    loadMore,
    refresh,
    updateFilters,
    params,
    rawReceipts: receipts,
  };
};
