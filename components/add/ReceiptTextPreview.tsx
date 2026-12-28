import { useState } from "react";
import {
  Text,
  View,
  TextInput,
  Pressable,
  StyleSheet,
  Platform,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { useTheme } from "@/utils/theme";
import {
  createEngine,
  partialReceipt,
  type ReviewDraft,
} from "@/vendor/receiptlab";
import {
  connect,
  disconnect,
  currentConnection,
  analyzeRemote,
  type ReviewTicket,
} from "@/utils/receiptLab";
import type { ReceiptFile } from "@/types/receipt";

const engine = createEngine();
export type ReceiptFill = ReviewDraft & { ticket?: ReviewTicket };

export default function ReceiptTextPreview({
  onApply,
  disabled,
  file,
}: {
  onApply: (data: ReceiptFill) => void;
  disabled: boolean;
  file: ReceiptFile | null;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [server, setServer] = useState(currentConnection);
  const [address, setAddress] = useState(server?.url ?? "");
  const [token, setToken] = useState("");
  const [text, setText] = useState("");
  const [result, setResult] = useState<ReceiptFill>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = [
    styles.input,
    { backgroundColor: colors.surfaceLight, color: colors.text },
  ];
  function reset() {
    setText("");
    setResult(undefined);
    setError("");
    setToken("");
    setSettings(false);
    setOpen(false);
  }
  async function run(task: () => Promise<void>) {
    setError("");
    setBusy(true);
    setResult(undefined);
    try {
      await task();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Check the receipt and PC connection.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function analyze(input: ReceiptFile | string) {
    if (
      typeof input === "string" &&
      (!input.trim() || input.split(/\r?\n/).some((line) => line.length > 2000))
    )
      throw Error("Paste receipt text with each item on its own line.");
    if (server) {
      const { receipt, ticket } = await analyzeRemote(server, input);
      setResult({ ...partialReceipt(receipt), ticket });
    } else if (typeof input === "string")
      setResult(partialReceipt(engine.analyze(input).receipt));
  }
  const action = (title: string, fn: () => void) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={fn}
      style={styles.button}
    >
      <Text style={{ color: colors.accent, fontWeight: "600" }}>{title}</Text>
    </Pressable>
  );
  const checks = result?.items.filter((t) => t.check).length ?? 0;
  return (
    <View style={[styles.panel, { backgroundColor: colors.surface }]}>
      {action(
        open ? "Cancel import" : "Fill from receipt",
        open ? reset : () => setOpen(true),
      )}
      {open && (
        <>
          {Platform.OS !== "web" && (
            <>
              {server
                ? action("Disconnect ReceiptLab", () => {
                    disconnect();
                    setServer(undefined);
                    setResult(undefined);
                    setError("");
                  })
                : action(
                    settings ? "Use text offline" : "Connect ReceiptLab",
                    () => {
                      setSettings(!settings);
                      setToken("");
                      setError("");
                      setResult(undefined);
                    },
                  )}
              {settings && (
                <>
                  <Text style={{ color: colors.textSecondary }}>
                    Use your private PC or Tailscale address. The token stays in
                    memory for this session.
                  </Text>
                  <TextInput
                    style={input}
                    placeholder="http://your-pc:8787"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={address}
                    onChangeText={setAddress}
                  />
                  <TextInput
                    style={input}
                    placeholder="ReceiptLab token"
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={token}
                    onChangeText={setToken}
                  />
                  {action("Connect", () =>
                    run(async () => {
                      setServer(await connect(address, token));
                      setSettings(false);
                      setToken("");
                    }),
                  )}
                </>
              )}
            </>
          )}
          {!settings && (
            <>
              <Text style={{ color: colors.textSecondary }}>
                {server
                  ? "Send a scan or text to " +
                    server.url +
                    ". Saving the receipt also sends your reviewed items for learning."
                  : "Paste Polish receipt text. Offline previews stay on this device and do not teach the server."}
              </Text>
              {server && (
                <>
                  {file &&
                    action("Read attached image", () =>
                      run(() => analyze(file)),
                    )}
                  {action("Choose PDF or image", () =>
                    run(async () => {
                      const pick = await DocumentPicker.getDocumentAsync({
                        type: ["application/pdf", "image/*"],
                        copyToCacheDirectory: true,
                      });
                      if (pick.canceled) return;
                      const f = pick.assets[0];
                      await analyze({
                        uri: f.uri,
                        type:
                          f.mimeType ||
                          (/\.pdf$/i.test(f.name)
                            ? "application/pdf"
                            : "image/jpeg"),
                        name: f.name,
                      });
                    }),
                  )}
                </>
              )}
              <TextInput
                accessibilityLabel="Receipt text"
                multiline
                autoCorrect={false}
                autoCapitalize="none"
                maxLength={30000}
                editable={!busy}
                value={text}
                onChangeText={(v) => {
                  setText(v);
                  setResult(undefined);
                  setError("");
                }}
                style={[
                  input,
                  { minHeight: 100, maxHeight: 210, textAlignVertical: "top" },
                ]}
              />
              {action("Preview receipt", () => run(() => analyze(text)))}
            </>
          )}
          {busy && (
            <Text style={{ color: colors.textSecondary }}>Processing…</Text>
          )}
          {!!error && <Text style={{ color: colors.error }}>{error}</Text>}
          {result && (
            <>
              <Text style={{ color: colors.text }}>
                {[result.vendor, result.date, result.time]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <Text style={{ color: colors.text }}>
                {result.items.length} products · {checks} to review ·{" "}
                {result.adjustments.length} unresolved adjustments
              </Text>
              {result.items.map((item, i) => (
                <Text
                  key={i}
                  style={{ color: item.check ? colors.error : colors.text }}
                >
                  {item.name} · {item.quantity || "?"} {item.unit} ·{" "}
                  {item.price || "?"}
                  {item.discount ? " − " + item.discount : ""}
                </Text>
              ))}
              <Text style={{ color: colors.text }}>
                Printed total {result.total || "unknown"} PLN
              </Text>
              <Text style={{ color: colors.textSecondary }}>
                Replace items and set PLN. Select the merchant before saving.
              </Text>
              {action("Apply to form", () => {
                onApply(result);
                reset();
              })}
            </>
          )}
        </>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  panel: {
    marginBottom: 20,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 6,
  },
  button: { minHeight: 44, justifyContent: "center" },
  input: { padding: 10, borderRadius: 8 },
});
