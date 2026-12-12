import { Stack } from "expo-router";

import { useThemeColors } from "@/hooks/use-theme-colors";

export default function BalancesLayout() {
  const colors = useThemeColors();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="adjust" options={{ presentation: "modal" }} />
    </Stack>
  );
}
