import { readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

export async function executeBatch(batch) {
  const directory = process.env.LOCALAPPDATA
    ? join(process.env.LOCALAPPDATA, "ReceiptLab")
    : join(homedir(), ".receiptlab");
  const token =
    process.env.RECEIPTLAB_API_TOKEN ??
    readFileSync(join(directory, "api-token.txt"), "utf8").trim();
  const response = await fetch("http://127.0.0.1:8787/v1/d1/query", {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ batch }),
  });
  const data = await response.json();
  if (!data.success) throw Error(data.error || "Local import failed");
  return data.result;
}
