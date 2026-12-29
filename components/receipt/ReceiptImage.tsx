import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Alert, Pressable, Text } from "react-native";
import { imageSource } from "@/hooks/receipt/uploadReceipt";
import { useTheme } from "@/utils/theme";
import React from "react";
import { Image, StyleSheet, View } from "react-native";

interface Props {
  uri?: string;
}

export const ReceiptImage: React.FC<Props> = ({ uri }) => {
  const { colors } = useTheme();

  const [busy, setBusy] = React.useState(false);
  if (!uri) return null;
  if (/^receiptlab:[a-f0-9-]{36}\.pdf$/.test(uri)) {
    const source = imageSource(uri.slice(0, -4));
    async function open() {
      setBusy(true);
      try {
        if (!source.headers) throw Error();
        const response = await fetch(source.uri, {
          headers: source.headers,
          redirect: "error",
        });
        if (!response.ok) throw Error();
        const file = new File(Paths.cache, "receipt-" + Date.now() + ".pdf");
        file.create();
        file.write(new Uint8Array(await response.arrayBuffer()));
        await Sharing.shareAsync(file.uri, {
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
        });
      } catch {
        Alert.alert(
          "Couldn’t open PDF",
          "Check your PC connection and try again.",
        );
      } finally {
        setBusy(false);
      }
    }
    return (
      <Pressable disabled={busy} onPress={open} style={styles.container}>
        <Text style={{ color: colors.accent }}>
          {busy ? "Opening…" : "Receipt PDF"}
        </Text>
      </Pressable>
    );
  }
  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <Image source={imageSource(uri)} style={styles.image} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
    borderRadius: 12,
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: 200,
    resizeMode: "cover",
  },
});
