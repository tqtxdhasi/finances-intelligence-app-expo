import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

interface Props {
  uri: string;
  thumbnail?: boolean;
}

// WKWebView opens the original cached document, including all its pages.
// Only the full-screen viewer takes touches. The thumbnail belongs to the form.
function ReceiptPdfPreview({ uri, thumbnail = false }: Props) {
  const [failed, setFailed] = React.useState(false);
  const local = uri.startsWith("file://");
  return (
    <View
      pointerEvents={thumbnail ? "none" : "auto"}
      accessibilityElementsHidden={thumbnail}
      style={[styles.page, thumbnail ? styles.thumbnail : styles.viewer]}
    >
      {failed || !local ? (
        <Text style={styles.error}>
          {thumbnail
            ? "Tap to open PDF"
            : "Preview unavailable. Use the share button to open the PDF."}
        </Text>
      ) : (
        <WebView
          source={{ uri }}
          allowingReadAccessToURL={uri}
          // Handle every navigation here so links never launch another app.
          originWhitelist={["*"]}
          onShouldStartLoadWithRequest={({ url }) =>
            url === uri || url === "about:blank"
          }
          javaScriptEnabled={false}
          incognito
          scrollEnabled={!thumbnail}
          showsVerticalScrollIndicator={!thumbnail}
          showsHorizontalScrollIndicator={false}
          startInLoadingState
          renderLoading={() => (
            <ActivityIndicator style={StyleSheet.absoluteFill} />
          )}
          onError={() => setFailed(true)}
          onContentProcessDidTerminate={() => setFailed(true)}
          style={styles.viewer}
        />
      )}
    </View>
  );
}

export default React.memo(ReceiptPdfPreview);

const styles = StyleSheet.create({
  page: {
    backgroundColor: "#fff",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbnail: { width: "100%", height: 200, borderRadius: 8 },
  viewer: { flex: 1 },
  error: { textAlign: "center", color: "#333", padding: 18 },
});
