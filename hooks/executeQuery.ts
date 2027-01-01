import { currentConnection } from "@/utils/receiptLab";

export async function executeBatch(
  batch: (
    | { sql: string; params?: unknown[] }
    | {
        operation: "receiptLines";
        receiptId: string;
        transactionId: string;
        categoryId?: string;
        replace?: boolean;
        items: { id: string; productName: string; rawName: string }[];
      }
  )[],
) {
  return request({ batch });
}

async function request(payload: object) {
  const server = currentConnection();
  if (!server) throw Error("Connect to ReceiptLab in Settings.");
  const response = await fetch(server.url + "/v1/d1/query", {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + server.token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success)
    throw Error(data.error || "Local finance query failed");
  return data.result;
}

export const executeQuery = async (
  sql: string,
  params: any[] = [],
): Promise<any> => {
  const result = (await request({ sql, params }))[0];
  if (!result) return [];

  const isSelect = sql.trim().toUpperCase().startsWith("SELECT");
  if (isSelect) {
    return result.results || [];
  }

  return {
    success: true,
    changes: result.meta?.changes || 0,
    results: result.results || [],
    lastRowId: result.meta?.last_row_id,
  };
};
