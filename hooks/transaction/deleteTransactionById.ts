// lib/db/transactions/deleteTransactionById.ts
import { executeQuery } from "../executeQuery";
// hooks/transaction/useDeleteTransaction.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { TRANSACTION_QUERY_KEY } from "./getTransactionById";
export async function deleteTransactionById(id: string): Promise<void> {
  // First, check if there's a linked receipt
  const receiptCheck = await executeQuery(
    "SELECT id FROM receipts WHERE transaction_id = ?",
    [id],
  );

  // If a receipt exists, we need to handle it
  if (receiptCheck && Array.isArray(receiptCheck) && receiptCheck.length > 0) {
    const receiptId = receiptCheck[0].id;

    // Delete receipt items first (cascade will handle it if FK is set, but we'll be explicit)
    await executeQuery("DELETE FROM receipt_items WHERE receipt_id = ?", [
      receiptId,
    ]);

    // Delete the receipt
    await executeQuery("DELETE FROM receipts WHERE id = ?", [receiptId]);
  }

  // Finally delete the transaction
  await executeQuery("DELETE FROM transactions WHERE id = ?", [id]);
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteTransactionById(id),
    onSuccess: (_, id) => {
      // Invalidate the transaction detail query
      queryClient.invalidateQueries({ queryKey: TRANSACTION_QUERY_KEY(id) });
      // Invalidate any transactions list queries
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}
