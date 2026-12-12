import { Stack } from "expo-router";

import { useThemeColors } from "@/hooks/use-theme-colors";

type RootStackProps = {
  hasBusiness: boolean;
};

export function RootStack({ hasBusiness }: RootStackProps) {
  const colors = useThemeColors();

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={hasBusiness}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="units" />
        <Stack.Screen name="business" />
        <Stack.Screen name="product" />
        <Stack.Screen name="sale" />
        <Stack.Screen name="customer" />
        <Stack.Screen name="expenses" />
        <Stack.Screen name="balances" />
        <Stack.Screen name="banks" />
      </Stack.Protected>
      <Stack.Protected guard={!hasBusiness}>
        <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
      </Stack.Protected>
    </Stack>
  );
}
