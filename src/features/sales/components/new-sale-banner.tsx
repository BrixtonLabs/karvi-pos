import ArrowRight from "lucide-react-native/icons/arrow-right";
import ShoppingCart from "lucide-react-native/icons/shopping-cart";
import { StyleSheet, View } from "react-native";

import { AppText, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

export function NewSaleBanner({ onPress }: { onPress: () => void }) {
  const colors = useThemeColors();

  return (
    <PressableScale accessibilityRole="button" onPress={onPress} style={[styles.banner, { backgroundColor: colors.primary }]}>
      <View style={[styles.icon, { backgroundColor: withAlpha(colors.onPrimary, 0.2) }]}>
        <ShoppingCart size={26} color={colors.onPrimary} />
      </View>
      <View style={styles.text}>
        <AppText variant="heading" tone="inverse">
          New sale
        </AppText>
        <AppText variant="caption" style={{ color: withAlpha(colors.onPrimary, 0.85) }}>
          Pick products and complete the sale
        </AppText>
      </View>
      <ArrowRight size={22} color={colors.onPrimary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
  },
  icon: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.lg,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
});
