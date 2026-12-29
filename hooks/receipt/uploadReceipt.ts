import { File } from "expo-file-system";
import { currentConnection } from "@/utils/receiptLab";
export async function uploadReceipt(
  localUri: string,
  _folder = "receipts",
): Promise<string> {
  const server = currentConnection();
  if (!server) throw Error("Connect to ReceiptLab first.");
  const file = new File(localUri);
  if (file.size > 20 * 1024 * 1024) throw Error("File exceeds 20 MiB.");
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const response = await fetch(server.url + "/v1/media", {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: "Bearer " + server.token,
      "Content-Type": isPdf ? "application/pdf" : file.type || "image/jpeg",
    },
    body: await file.arrayBuffer(),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Upload failed");
  return "receiptlab:" + data.id + (isPdf ? ".pdf" : "");
}

export function imageSource(uri: string) {
  const server = currentConnection();
  if (!server || !/^receiptlab:[a-f0-9-]{36}$/.test(uri)) return { uri };
  return {
    uri: server.url + "/v1/media/" + uri.slice("receiptlab:".length),
    headers: { Authorization: "Bearer " + server.token },
  };
}
