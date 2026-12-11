import { Stack } from "expo-router";

import { useThemeColors } from "@/hooks/use-theme-colors";

export default function ProductLayout() {
  const colors = useThemeColors();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="new" options={{ presentation: "modal" }} />
      <Stack.Screen name="[id]/index" />
      <Stack.Screen name="[id]/edit" options={{ presentation: "modal" }} />
      <Stack.Screen name="[id]/adjust-stock" options={{ presentation: "modal" }} />
    </Stack>
  );
}
