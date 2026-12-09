import ArrowRight from "lucide-react-native/icons/arrow-right";
import ScanBarcode from "lucide-react-native/icons/scan-barcode";
import { StyleSheet, View } from "react-native";

import { AppText, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

export function NewSaleBanner() {
  const colors = useThemeColors();

  return (
    <PressableScale accessibilityRole="button" style={[styles.banner, { backgroundColor: colors.primary }]}>
      <View style={[styles.icon, { backgroundColor: withAlpha(colors.onPrimary, 0.2) }]}>
        <ScanBarcode size={26} color={colors.onPrimary} />
      </View>
      <View style={styles.text}>
        <AppText variant="heading" tone="inverse">
          New sale
        </AppText>
        <AppText variant="caption" style={{ color: withAlpha(colors.onPrimary, 0.85) }}>
          Open the POS and start checkout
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
