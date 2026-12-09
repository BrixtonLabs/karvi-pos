import { Stack } from "expo-router";

import { useThemeColors } from "@/hooks/use-theme-colors";

type RootStackProps = {
  /** True once a business exists in SQLite; decides between onboarding and the main app. */
  hasBusiness: boolean;
};

export function RootStack({ hasBusiness }: RootStackProps) {
  const colors = useThemeColors();

  // Protected guards (not redirects): when onboarding completes and `hasBusiness` flips, the
  // onboarding screens and their history are removed and the main tabs become the only route.
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={hasBusiness}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
      </Stack.Protected>
      <Stack.Protected guard={!hasBusiness}>
        <Stack.Screen name="onboarding" options={{ animation: "fade" }} />
      </Stack.Protected>
    </Stack>
  );
}
