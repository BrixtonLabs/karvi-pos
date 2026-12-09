import { DatabaseZap, RotateCw } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText, Button, IconBadge } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useAppStore } from "@/stores/app-store";

/** Shown instead of the app when local database initialization fails. */
export function StartupErrorScreen() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const error = useAppStore((state) => state.error);
  const retrying = useAppStore((state) => state.status === "loading");
  const initialize = useAppStore((state) => state.initialize);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + Spacing.xl },
      ]}
    >
      <View style={styles.body}>
        <IconBadge icon={DatabaseZap} tone="danger" size={72} />
        <AppText variant="title" style={styles.center} accessibilityRole="header">
          We couldn&apos;t open your data
        </AppText>
        <AppText tone="secondary" style={styles.center}>
          Karvi stores everything on this device. Something went wrong while loading it — your data has not been
          changed. Please try again.
        </AppText>
        {error && (
          <AppText variant="caption" tone="muted" style={styles.center} selectable>
            {error}
          </AppText>
        )}
      </View>
      <Button label={retrying ? "Retrying…" : "Try again"} icon={RotateCw} size="lg" loading={retrying} onPress={initialize} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    justifyContent: "space-between",
  },
  body: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.md,
  },
  center: {
    textAlign: "center",
  },
});
