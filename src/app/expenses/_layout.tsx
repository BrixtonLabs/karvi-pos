import { Stack } from "expo-router";

import { useThemeColors } from "@/hooks/use-theme-colors";

export default function ExpensesLayout() {
  const colors = useThemeColors();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="new" options={{ presentation: "modal" }} />
      <Stack.Screen name="[id]" options={{ presentation: "modal" }} />
      <Stack.Screen name="categories/index" />
      <Stack.Screen name="categories/new" options={{ presentation: "modal" }} />
      <Stack.Screen name="categories/[id]" options={{ presentation: "modal" }} />
    </Stack>
  );
}
