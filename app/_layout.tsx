import { useEffect, useState } from "react";
import ReceiptLabSettings from "@/components/profile/ReceiptLabSettings";
import { useTheme } from "@/utils/theme";
import { ScrollView, Text } from "react-native";
import { useReceiptLab, restoreReceiptLab } from "@/utils/receiptLab";
// app/_layout.tsx (or RootLayout)
import { useFirstLaunch } from "@/hooks/useFirstLaunch";
import { useSyncSettings } from "@/hooks/useSyncSettings";
import { useUser } from "@/hooks/useUser";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import OnboardingScreen from "./onboarding";
import QueryProvider from "./providers/QueryProvider";

function LayoutContent() {
  const insets = useSafeAreaInsets();
  const { loading: userLoading, userId } = useUser();
  const { isFirstLaunch, markFirstLaunchDone } = useFirstLaunch();

  // This will sync settings between store and DB
  useSyncSettings();

  if (userLoading || isFirstLaunch === null) {
    return (
      <View
        style={[
          styles.loadingContainer,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (isFirstLaunch) {
    return (
      <View
        style={[
          styles.container,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        <OnboardingScreen onComplete={markFirstLaunchDone} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      <Stack screenOptions={{ headerShown: false }} />
    </View>
  );
}

function FinanceStartup() {
  const { server, online } = useReceiptLab();
  const { colors, styles: theme } = useTheme();
  const [restored, setRestored] = useState(false);
  const [ready, setReady] = useState(false);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    void restoreReceiptLab().finally(() => setRestored(true));
  }, []);
  useEffect(() => {
    if (!server) setReady(false);
    else if (online) setReady(true);
  }, [server, online]);
  if (!restored) return <ActivityIndicator style={styles.loadingContainer} />;
  if (server && ready)
    return (
      <QueryProvider>
        <LayoutContent />
      </QueryProvider>
    );
  return (
    <ScrollView
      style={theme.container}
      contentContainerStyle={{
        paddingTop: insets.top + 24,
        paddingHorizontal: 20,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View style={theme.card}>
        <Text style={theme.title}>ReceiptLab</Text>
        <Text style={{ color: colors.textSecondary, marginVertical: 14 }}>
          Connect to the PC that stores your finances.
        </Text>
        <ReceiptLabSettings />
      </View>
    </ScrollView>
  );
}

export default function RootLayout() {
  const { colors, theme } = useTheme();
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <FinanceStartup />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});
