import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";

import { AppReveal } from "@/components/layout/app-reveal";
import { ActionSheetHost } from "@/components/ui";
import { RootStack } from "@/components/navigation/root-stack";
import { AnimatedSplash } from "@/features/splash";
import { StartupErrorScreen } from "@/features/startup/startup-error-screen";
import { useAppFonts } from "@/hooks/use-app-fonts";
import { useNotificationNavigation } from "@/hooks/use-notification-navigation";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { configureNotifications } from "@/lib/notifications";
import { ThemeProvider, useTheme } from "@/providers/theme-provider";
import { useAppStore } from "@/stores/app-store";

SplashScreen.preventAutoHideAsync();
configureNotifications();

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}

function AppShell() {
  const fontsReady = useAppFonts();
  const colors = useThemeColors();
  const { colorScheme } = useTheme();
  const reveal = useSharedValue(0);
  const [splashVisible, setSplashVisible] = useState(true);
  const status = useAppStore((state) => state.status);
  const hasBusiness = useAppStore((state) => state.activeBusiness !== null);
  const initialize = useAppStore((state) => state.initialize);

  useEffect(() => {
    initialize();
  }, [initialize]);

  useNotificationNavigation(fontsReady && status === "ready" && hasBusiness && !splashVisible);

  const handleSplashFinish = useCallback(() => setSplashVisible(false), []);

  if (!fontsReady) return null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={colorScheme === "light" ? "dark" : "light"} />
      <AppReveal progress={reveal}>
        {status === "ready" ? (
          <RootStack hasBusiness={hasBusiness} />
        ) : status === "loading" && splashVisible ? null : (
          <StartupErrorScreen />
        )}
      </AppReveal>
      {status === "ready" && <ActionSheetHost />}
      {splashVisible && (
        <AnimatedSplash isReady={status !== "loading"} reveal={reveal} onFinish={handleSplashFinish} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
