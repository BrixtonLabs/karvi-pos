import { Stack } from "expo-router";

import { useThemeColors } from "@/hooks/use-theme-colors";

export default function BusinessLayout() {
  const colors = useThemeColors();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="profile" options={{ presentation: "modal" }} />
      <Stack.Screen name="owner" options={{ presentation: "modal" }} />
    </Stack>
  );
}
