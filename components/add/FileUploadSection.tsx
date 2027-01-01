import { executeQuery } from "@/hooks/executeQuery";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import {
  analyzeRemote,
  currentConnection,
  type ReviewTicket,
  type ScanDefaults,
} from "@/utils/receiptLab";
import { partialReceipt, type ReviewDraft } from "@/vendor/receiptlab";
import { useTheme } from "@/utils/theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Image,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { ReceiptFile } from "../../types/receipt";
import CameraButton from "./CameraButton";
import GalleryButton from "./GalleryButton";
import ReceiptPdfPreview from "./ReceiptPdfPreview";

export type ReceiptFill = ReviewDraft & {
  ticket?: ReviewTicket;
  autofill?: ScanDefaults;
};

interface Props {
  scan?: {
    busy: boolean;
    setBusy: (busy: boolean) => void;
    apply: (fill: ReceiptFill) => void;
    hasItems: boolean;
  };
  file: ReceiptFile | null;
  onFileSelected: (file: ReceiptFile) => void;
  onRemoveFile: () => void;
  onPreviewPress: () => void;
  isUploading?: boolean;
}

export function openReceiptPdf(uri: string) {
  return Sharing.shareAsync(uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf" });
}

export default function FileUploadSection({
  file,
  onFileSelected,
  onRemoveFile,
  onPreviewPress,
  scan,
  isUploading = false,
}: Props) {
  const { colors, styles: themeStyles } = useTheme();

  const [error, setError] = React.useState("");
  const busy = isUploading || scan?.busy;
  const pdf = file?.type === "application/pdf";

  async function read(next: ReceiptFile) {
    if (!scan || busy) return;
    scan.setBusy(true);
    setError("");
    try {
      const connection = currentConnection();
      if (!connection) throw Error();
      const { receipt, ticket, autofill } = await analyzeRemote(connection, next);
      const draft = partialReceipt(receipt);
      const defaults = autofill ?? {};
      // Recheck the live database before offering to create a merchant.
      if (draft.vendor.trim() && !defaults.merchant && !defaults.merchantChoices?.length) {
        const rows = await executeQuery(
          "SELECT id, name, tax_registration_id FROM merchants WHERE trim(name) = ? COLLATE NOCASE",
          [draft.vendor.trim()],
        );
        const choices = rows.map(({ id, name }: { id: string; name: string }) => ({
          id, name, address: "",
        }));
        const tax = rows[0]?.tax_registration_id?.replace(/\D/g, "");
        if (rows.length === 1 && (!tax || !receipt.nip || tax === receipt.nip))
          defaults.merchant = choices[0];
        else defaults.merchantChoices = choices;
      }
      const fill = { ...draft, ticket, autofill: defaults };
      onFileSelected(next);
      scan.apply(fill);
    } catch {
      if (!scan.hasItems && !file) onFileSelected(next);
      setError(
        scan.hasItems || file
          ? "Couldn’t read this file. Your receipt is unchanged."
          : "Couldn’t read this file. Try another scan or enter items below.",
      );
    } finally {
      scan.setBusy(false);
    }
  }

  function select(next: ReceiptFile) {
    if (busy) return;
    if (!scan) return onFileSelected(next);
    if (!scan.hasItems) return void read(next);
    Alert.alert(
      "Replace receipt?",
      "A successful scan will replace the current items and receipt details.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Replace", onPress: () => void read(next) },
      ],
    );
  }

  async function pickPdf() {
    try {
      const pick = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
      });
      if (pick.canceled) return;
      const { uri, name } = pick.assets[0];
      select({ uri, name, type: "application/pdf" });
    } catch {
      setError("Couldn’t open the file picker.");
    }
  }

  return (
    <View
      style={[
        styles.section,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Text style={[themeStyles.title, styles.sectionTitle]}>
        {scan ? "Receipt" : "Receipt Image (Optional)"}
      </Text>

      <View style={styles.fileButtons}>
        <CameraButton onFileSelected={select} />
        <GalleryButton onFileSelected={select} />
        {scan && (
          <TouchableOpacity
            onPress={pickPdf}
            disabled={busy}
            style={[styles.pdfButton, { backgroundColor: colors.surfaceLight }]}
          >
            <Ionicons name="document-text" size={24} color={colors.accent} />
            <Text style={{ color: colors.text, fontSize: 12, marginTop: 8 }}>
              PDF
            </Text>
          </TouchableOpacity>
        )}
      </View>
      {scan?.busy && (
        <View style={styles.progress}>
          <ActivityIndicator color={colors.accent} />
          <Text style={{ color: colors.textSecondary }}>Reading receipt…</Text>
        </View>
      )}
      {!!error && (
        <Text style={{ color: colors.error, marginTop: 10 }}>{error}</Text>
      )}
      {file && !scan?.busy && (
        <TouchableOpacity
          style={[styles.filePreview, { backgroundColor: colors.surfaceLight }]}
          accessibilityRole="button"
          accessibilityLabel={pdf ? "Open receipt PDF" : "Preview receipt image"}
          onPress={
            pdf && Platform.OS !== "ios"
              ? () =>
                  void openReceiptPdf(file.uri).catch(() => setError("Couldn’t open PDF."))
              : onPreviewPress
          }
          disabled={isUploading}
        >
          {pdf && Platform.OS === "ios" ? (
            <ReceiptPdfPreview key={file.uri} uri={file.uri} thumbnail />
          ) : pdf ? (
            <Text
              numberOfLines={1}
              style={{ color: colors.accent, paddingRight: 28 }}
            >
              {file.name}
            </Text>
          ) : (
            <Image source={{ uri: file.uri }} style={styles.imagePreview} />
          )}
          <TouchableOpacity
            disabled={busy}
            accessibilityLabel="Remove attachment"
            onPress={(event) => {
              event.stopPropagation();
              setError("");
              onRemoveFile();
            }}
            style={styles.removeFile}
          >
            <Ionicons name="close-circle" size={24} color={colors.error} />
          </TouchableOpacity>
          {isUploading && (
            <View style={styles.uploadOverlay}>
              <ActivityIndicator size="large" color="#fff" />
              <Text style={styles.uploadOverlayText}>Uploading…</Text>
            </View>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
  },
  sectionTitle: {
    fontSize: 18,
    marginBottom: 16,
  },
  fileButtons: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  pdfButton: {
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    flex: 1,
    marginHorizontal: 4,
  },
  progress: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  filePreview: {
    marginTop: 16,
    alignItems: "center",
    borderRadius: 8,
    padding: 12,
    position: "relative",
  },
  imagePreview: {
    width: "100%",
    height: 200,
    borderRadius: 8,
  },
  removeFile: {
    position: "absolute",
    top: 8,
    right: 8,
  },
  uploadOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },
  uploadOverlayText: {
    color: "#fff",
    marginTop: 8,
    fontWeight: "500",
  },
});
