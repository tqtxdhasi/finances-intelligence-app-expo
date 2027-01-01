import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { useSyncExternalStore } from "react";
import type { ReceiptFile } from "@/types/receipt";
import type { Receipt, ReviewLine } from "@/vendor/receiptlab";
import { File } from "expo-file-system";

export type Connection = { url: string; token: string };
export type ReviewTicket = {
  sourceId: string;
  reviewId: string;
  connection: Connection;
};
export type MerchantMatch = { id: string; name: string; address: string; locationId?: string };
export type ScanDefaults = {
  productMatches?: { suggestion?: { id: string; name: string }; code: string; productId?: string; name?: string; ambiguous?: boolean; packSize?: string; packUnit?: string; checkSize?: boolean }[];
  merchant?: MerchantMatch;
  merchantChoices?: (MerchantMatch & { hint?: string })[];
  receiptAddress?: string;
  payment?: string;
};
type Analysis = {
  receipt: Receipt;
  sourceId: string;
  reviewId: string;
  autofill?: ScanDefaults;
};
const key = "receiptlab.connection.v1";
const listeners = new Set<() => void>();
let state = {
  server: undefined as Connection | undefined,
  busy: false,
  error: "",
  online: false,
};
function publish(update: Partial<typeof state>) {
  state = { ...state, ...update };
  listeners.forEach((fn) => fn());
}
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
const snapshot = () => state;
export function useReceiptLab() {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
export function currentConnection() {
  return state.server;
}

// Serialize startup, changes and reset so a late restore cannot undo Forget.
let pending = Promise.resolve();
function manage(task: () => Promise<void>) {
  const operation = pending.then(async () => {
    publish({ busy: true, error: "" });
    try {
      await task();
    } catch (e) {
      publish({
        error: e instanceof Error ? e.message : "ReceiptLab unavailable.",
      });
      throw e;
    } finally {
      publish({ busy: false });
    }
  });
  pending = operation.catch(() => {});
  return operation;
}
export function disconnect() {
  return manage(async () => {
    if (Platform.OS !== "web") await SecureStore.deleteItemAsync(key);
    publish({ server: undefined, online: false });
  });
}
function credentials(address: string, token: string) {
  const url = address.trim().replace(/\/(v1\/?)?$/, "");
  if (
    !/^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(url) ||
    !/^[\x21-\x7e]{24,256}$/.test(token.trim())
  )
    throw Error("Enter your PC address and ReceiptLab token.");
  return { url, token: token.trim() };
}
async function check(server: Connection) {
  const health = await request<{ confirmations: boolean }>(server, "health");
  if (!health.confirmations)
    throw Error("Enable learning on the ReceiptLab server.");
}
export function reconnect() {
  return manage(async () => {
    const server = state.server;
    if (!server) return;
    try {
      await check(server);
      publish({ online: true });
    } catch (e) {
      publish({ online: false });
      throw e;
    }
  });
}
export async function restoreReceiptLab() {
  if (Platform.OS === "web") return;
  await manage(async () => {
    if (state.server) return;
    const raw = await SecureStore.getItemAsync(key);
    if (!raw) return;
    const saved = JSON.parse(raw);
    publish({ server: credentials(saved.url, saved.token) });
  }).catch(() => {});
  if (state.server) await reconnect().catch(() => {});
}
export function connect(address: string, token: string) {
  return manage(async () => {
    const server = credentials(address, token);
    await check(server);
    await SecureStore.setItemAsync(key, JSON.stringify(server), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    publish({ server, online: true });
  });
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
    if (server === state.server && response.ok)
      publish({ online: true, error: "" });
    if (server === state.server && response.status === 401)
      publish({
        online: false,
        error: "Forget the server and enter the updated token.",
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
  } catch (error) {
    if (
      server === state.server &&
      (error instanceof TypeError || controller.signal.aborted)
    )
      publish({
        online: false,
        error: "Check your PC connection and ReceiptLab token.",
      });
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
export async function requireReceiptSupport() {
  const connection = currentConnection();
  if (!connection) throw Error("Connect to ReceiptLab in Settings.");
  const health = await request<{ receiptLines?: boolean }>(connection, "health");
  if (!health.receiptLines)
    throw Error("Restart the ReceiptLab API on your PC, then save again. This server cannot save receipt items.");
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

  const { sourceId, reviewId, receipt, autofill } = await request<Analysis>(
    server,
    "analyze",
    body,
  );
  if (!reviewId || !receipt?.items?.length)
    throw Error("No product lines found. Try a clearer scan.");
  return { receipt, autofill, ticket: { sourceId, reviewId, connection: server } };
}

export async function confirmReview(
  ticket: ReviewTicket,
  vendor: string,
  total: string,
  items: ReviewLine[],
  transactionId: string,
  paymentEdited: boolean,
) {
  const { connection: server, sourceId, reviewId } = ticket;
  const result = await request<{ ok: boolean }>(server, "confirm", {
    sourceId,
    reviewId,
    transactionId,
    paymentEdited,
    vendor,
    total,
    currency: "PLN",
    items: items.map(
      ({ sourceLine, name, quantity, unit, price, discount, priceIsTotal }) => ({
        sourceLine,
        name,
        quantity,
        unit,
        price,
        priceIsTotal,
        discount,
      }),
    ),
  });
  if (!result.ok) throw Error("Confirmation failed");
}
