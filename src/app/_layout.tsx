import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";

import { AppReveal } from "@/components/layout/app-reveal";
import { RootStack } from "@/components/navigation/root-stack";
import { AnimatedSplash } from "@/features/splash";
import { useAppFonts } from "@/hooks/use-app-fonts";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { ThemeProvider, useTheme } from "@/providers/theme-provider";

SplashScreen.preventAutoHideAsync();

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

  const handleSplashFinish = useCallback(() => setSplashVisible(false), []);

  if (!fontsReady) return null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={splashVisible || colorScheme === "light" ? "dark" : "light"} />
      <AppReveal progress={reveal}>
        <RootStack />
      </AppReveal>
      {splashVisible && <AnimatedSplash isReady reveal={reveal} onFinish={handleSplashFinish} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
