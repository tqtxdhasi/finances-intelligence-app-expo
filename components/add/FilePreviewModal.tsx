import { imageSource } from "@/hooks/receipt/uploadReceipt";
import * as Sharing from "expo-sharing";
import ReceiptPdfPreview from "./ReceiptPdfPreview";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  Alert,
  useWindowDimensions,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { ReceiptFile } from "../../types/receipt";

interface Props {
  visible: boolean;
  file: ReceiptFile | null;
  onClose: () => void;
}

export default function FilePreviewModal({ visible, file, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  if (!file || !visible) return null;
  const pdf = file.type === "application/pdf";

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          <View style={styles.header}>
            <Text style={styles.title}>Preview</Text>
            {pdf && (
              <TouchableOpacity
                accessibilityLabel="Share receipt PDF"
                hitSlop={8}
                style={{ marginRight: 24 }}
                onPress={() => {
                  void Sharing.shareAsync(file.uri, {
                    mimeType: "application/pdf",
                    UTI: "com.adobe.pdf",
                  }).catch(() => Alert.alert("Couldn’t open PDF"));
                }}
              >
                <Ionicons name="share-outline" size={24} color="#fff" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              accessibilityLabel="Close preview"
              hitSlop={8}
              onPress={onClose}
            >
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
          </View>

          {pdf ? (
            <ReceiptPdfPreview key={file.uri} uri={file.uri} />
          ) : (
            <ScrollView
              contentContainerStyle={styles.imageScroll}
              minimumZoomScale={1}
              maximumZoomScale={3}
              showsVerticalScrollIndicator={false}
              showsHorizontalScrollIndicator={false}
            >
              <Image
                source={imageSource(file.uri)}
                style={{ width, height: height - 100 }}
                resizeMode="contain"
              />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#000",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    paddingTop: 48,
    backgroundColor: "rgba(0,0,0,0.8)",
    zIndex: 10,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
  },
  imageScroll: {
    flexGrow: 1,
    justifyContent: "center",
  },
});
