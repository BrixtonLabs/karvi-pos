import { StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

type OnboardingProgressProps = {
  step: number;
  total: number;
};

export function OnboardingProgress({ step, total }: OnboardingProgressProps) {
  const colors = useThemeColors();

  return (
    <View
      style={styles.container}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: step }}
    >
      <AppText variant="caption" tone="primary">
        STEP {step} OF {total}
      </AppText>
      <View style={styles.bars}>
        {Array.from({ length: total }, (_, index) => (
          <View
            key={index}
            style={[styles.bar, { backgroundColor: index < step ? colors.primary : colors.border }]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm,
  },
  bars: {
    flexDirection: "row",
    gap: Spacing.xs + 2,
  },
  bar: {
    flex: 1,
    height: 5,
    borderRadius: Radius.pill,
  },
});
