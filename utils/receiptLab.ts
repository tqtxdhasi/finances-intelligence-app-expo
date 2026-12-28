import type { ReceiptFile } from "@/types/receipt";
import type { Receipt, ReviewLine } from "@/vendor/receiptlab";
import { File } from "expo-file-system";

export type Connection = { url: string; token: string };
export type ReviewTicket = {
  sourceId: string;
  reviewId: string;
  connection: Connection;
};
type Analysis = { receipt: Receipt; sourceId: string; reviewId: string };
// The bearer token lives only in this app session.
let connection: Connection | undefined;
export function currentConnection() {
  return connection;
}
export function disconnect() {
  connection = undefined;
}

async function request<T>(
  server: Connection,
  path: string,
  body?: FormData | object,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    path === "analyze" ? 125000 : 10000,
  );
  try {
    const multipart = body instanceof FormData;
    const response = await fetch(server.url + "/v1/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + server.token,
        ...(body && !multipart ? { "Content-Type": "application/json" } : {}),
      },
      body: body
        ? multipart
          ? (body as FormData)
          : JSON.stringify(body)
        : undefined,
      signal: controller.signal,
      redirect: "error",
    });
    if (!response.ok)
      throw Error(
        response.status === 401
          ? "Check your ReceiptLab token."
          : "ReceiptLab could not process this request (" +
              response.status +
              ").",
      );
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}
export async function connect(address: string, token: string) {
  const url = address.trim().replace(/\/(v1\/?)?$/, "");
  if (!/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(url) || !token.trim())
    throw Error("Enter your PC address and token.");
  const server = { url, token: token.trim() };
  const health = await request<{ confirmations: boolean }>(server, "health");
  if (!health.confirmations)
    throw Error("Start the updated ReceiptLab server with learning enabled.");
  connection = server;
  return server;
}

export async function analyzeRemote(
  server: Connection,
  input: ReceiptFile | string,
) {
  let body: FormData | { text: string };
  if (typeof input === "string") {
    body = { text: input };
  } else {
    body = new FormData();
    // File is a Blob subclass and carries the filename/type from the URI,
    // which expo/fetch accepts. The { uri, name, type } object does not.
    body.append("file", new File(input.uri));
  }

  const { sourceId, reviewId, receipt } = await request<Analysis>(
    server,
    "analyze",
    body,
  );
  if (!reviewId || !receipt?.items?.length)
    throw Error("No product lines found. Try a clearer scan.");
  return { receipt, ticket: { sourceId, reviewId, connection: server } };
}

export async function confirmReview(
  ticket: ReviewTicket,
  vendor: string,
  total: string,
  items: ReviewLine[],
) {
  const { connection: server, sourceId, reviewId } = ticket;
  const result = await request<{ ok: boolean }>(server, "confirm", {
    sourceId,
    reviewId,
    vendor,
    total,
    currency: "PLN",
    items: items.map(
      ({ sourceLine, name, quantity, unit, price, discount }) => ({
        sourceLine,
        name,
        quantity,
        unit,
        price,
        discount,
      }),
    ),
  });
  if (!result.ok) throw Error("Confirmation failed");
}
