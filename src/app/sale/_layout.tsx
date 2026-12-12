import { Stack } from "expo-router";

import { useThemeColors } from "@/hooks/use-theme-colors";

export default function SaleLayout() {
  const colors = useThemeColors();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="new" />
      <Stack.Screen name="history" />
      <Stack.Screen name="customer" options={{ presentation: "modal" }} />
      <Stack.Screen name="[id]/index" />
      <Stack.Screen name="[id]/return" options={{ presentation: "modal" }} />
    </Stack>
  );
}
