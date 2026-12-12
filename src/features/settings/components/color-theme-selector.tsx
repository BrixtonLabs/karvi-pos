import Check from "lucide-react-native/icons/check";
import { StyleSheet, View } from "react-native";

import { AppText, Card, PressableScale } from "@/components/ui";
import { COLOR_THEME_LABELS, COLOR_THEMES, themeColors } from "@/constants/colors";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useTheme } from "@/providers/theme-provider";

export function ColorThemeSelector() {
  const colors = useThemeColors();
  const { colorTheme, colorScheme, setColorTheme } = useTheme();

  return (
    <Card style={styles.card} accessibilityRole="radiogroup" accessibilityLabel="Color theme">
      {COLOR_THEMES.map((theme) => {
        const active = theme === colorTheme;
        const palette = themeColors(theme, colorScheme);
        const label = COLOR_THEME_LABELS[theme];
        return (
          <View key={theme} style={styles.slot}>
            <PressableScale
              onPress={() => setColorTheme(theme)}
              pressedScale={0.96}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${label} color theme`}
              style={[
                styles.option,
                { borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.accent : colors.surface },
              ]}
            >
              <View style={[styles.preview, { backgroundColor: palette.background, borderColor: palette.border }]}>
                <View style={[styles.swatch, { backgroundColor: palette.primary }]}>
                  {active && <Check size={16} color={palette.onPrimary} strokeWidth={3} />}
                </View>
                <View style={styles.bars}>
                  <View style={[styles.bar, { backgroundColor: palette.accent }]} />
                  <View style={[styles.bar, styles.barShort, { backgroundColor: palette.surfaceSecondary }]} />
                </View>
              </View>
              <AppText variant="label" tone={active ? "primary" : "default"}>
                {label}
              </AppText>
            </PressableScale>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: Spacing.sm,
    padding: Spacing.sm,
  },
  slot: {
    flex: 1,
  },
  option: {
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  preview: {
    alignSelf: "stretch",
    alignItems: "center",
    gap: Spacing.sm,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  swatch: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.pill,
  },
  bars: {
    alignSelf: "stretch",
    alignItems: "center",
    gap: Spacing.xxs,
  },
  bar: {
    alignSelf: "stretch",
    height: 6,
    borderRadius: Radius.pill,
  },
  barShort: {
    width: "60%",
    alignSelf: "center",
  },
});
