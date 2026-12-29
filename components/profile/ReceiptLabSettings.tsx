import { useState } from "react";
import { Text, TextInput, Pressable, View } from "react-native";
import { useTheme } from "@/utils/theme";
import {
  connect,
  disconnect,
  reconnect,
  useReceiptLab,
} from "@/utils/receiptLab";

export default function ReceiptLabSettings() {
  const { colors } = useTheme();
  const { server, online, busy, error } = useReceiptLab();
  const [address, setAddress] = useState(
    process.env.EXPO_PUBLIC_RECEIPTLAB_URL ?? "",
  );
  const [token, setToken] = useState("");
  const input = {
    backgroundColor: colors.surfaceLight,
    color: colors.text,
    padding: 12,
    borderRadius: 10,
  };
  const button = (label: string, task: () => Promise<void>) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      style={{ paddingVertical: 10 }}
      onPress={() =>
        void task().catch(() => {
          /* Displayed below */
        })
      }
    >
      <Text style={{ color: colors.accent, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 10 }}>
      {server ? (
        <>
          <Text style={{ color: colors.text }}>
            {busy
              ? "Checking…"
              : online
                ? "Connected"
                : "Offline · saved on this device"}
          </Text>
          <Text style={{ color: colors.textSecondary }}>{server.url}</Text>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            {button("Test connection", reconnect)}
            {button("Forget server", async () => {
              await disconnect();
              setAddress(server.url);
              setToken("");
            })}
          </View>
        </>
      ) : (
        <>
          <Text style={{ color: colors.textSecondary }}>
            Use your private PC or Tailscale address. The token is saved
            securely on this device.
          </Text>
          <TextInput
            style={input}
            editable={!busy}
            accessibilityLabel="ReceiptLab server URL"
            placeholder="Server URL"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={address}
            onChangeText={setAddress}
          />
          <TextInput
            style={input}
            editable={!busy}
            accessibilityLabel="ReceiptLab token"
            placeholder="ReceiptLab token"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            value={token}
            onChangeText={setToken}
          />
          {button(busy ? "Connecting…" : "Connect ReceiptLab", async () => {
            await connect(address, token);
            setToken("");
          })}
        </>
      )}
      {!!error && <Text style={{ color: colors.error }}>{error}</Text>}
    </View>
  );
}
