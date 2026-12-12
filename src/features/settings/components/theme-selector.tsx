import type { LucideIcon } from "lucide-react-native";
import Check from "lucide-react-native/icons/check";
import Moon from "lucide-react-native/icons/moon";
import Smartphone from "lucide-react-native/icons/smartphone";
import Sun from "lucide-react-native/icons/sun";
import { Fragment } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, Card, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { useTheme, type ThemePreference } from "@/providers/theme-provider";

const OPTIONS: readonly { value: ThemePreference; label: string; subtitle: string; icon: LucideIcon }[] = [
  { value: "light", label: "Light", subtitle: "Bright background, dark text", icon: Sun },
  { value: "dark", label: "Dark", subtitle: "Dark background, easier at night", icon: Moon },
  { value: "system", label: "System", subtitle: "Match your device setting", icon: Smartphone },
];

export function ThemeSelector() {
  const colors = useThemeColors();
  const { preference, setPreference } = useTheme();

  return (
    <Card style={styles.card} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
      {OPTIONS.map(({ value, label, subtitle, icon: Icon }, index) => {
        const active = value === preference;
        return (
          <Fragment key={value}>
            {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            <PressableScale
              onPress={() => setPreference(value)}
              pressedScale={0.98}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${label} theme`}
              style={[styles.row, active && { backgroundColor: colors.accent }]}
            >
              <View style={[styles.iconButton, { backgroundColor: active ? colors.primary : colors.surfaceSecondary }]}>
                <Icon size={20} color={active ? colors.onPrimary : colors.textSecondary} strokeWidth={2.2} />
              </View>
              <View style={styles.text}>
                <AppText variant="label" tone={active ? "primary" : "default"}>
                  {label}
                </AppText>
                <AppText variant="caption" tone="secondary">
                  {subtitle}
                </AppText>
              </View>
              <View
                style={[
                  styles.radio,
                  active
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { borderColor: colors.textMuted },
                ]}
              >
                {active && <Check size={14} color={colors.onPrimary} strokeWidth={3} />}
              </View>
            </PressableScale>
          </Fragment>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.md,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
  radio: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.pill,
    borderWidth: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: Spacing.md,
  },
});
