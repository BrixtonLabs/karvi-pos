import { ChevronRight, Store } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { AppText, IconBadge, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

export function BusinessProfileCard() {
  const colors = useThemeColors();

  return (
    <PressableScale
      accessibilityRole="button"
      pressedScale={0.98}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <IconBadge icon={Store} size={56} />
      <View style={styles.text}>
        <AppText variant="heading">Your Business</AppText>
        <AppText variant="caption" tone="secondary">
          Complete your business profile
        </AppText>
      </View>
      <ChevronRight size={20} color={colors.primary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
});
