import { Stack } from "expo-router";

import { useThemeColors } from "@/hooks/use-theme-colors";

export default function CustomerLayout() {
  const colors = useThemeColors();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="new" options={{ presentation: "modal" }} />
      <Stack.Screen name="[id]/index" />
      <Stack.Screen name="[id]/edit" options={{ presentation: "modal" }} />
      <Stack.Screen name="[id]/payment" options={{ presentation: "modal" }} />
    </Stack>
  );
}
