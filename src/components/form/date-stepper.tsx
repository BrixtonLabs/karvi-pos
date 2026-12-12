import CalendarDays from "lucide-react-native/icons/calendar-days";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { daysBetween, formatDateKey, shiftDateKey } from "@/lib/date";

type DateStepperProps = {
  label: string;
  value: string;
  today: string;
  oldestDays: number;
  error?: string;
  onChange: (value: string) => void;
};

export function DateStepper({ label, value, today, oldestDays, error, onChange }: DateStepperProps) {
  const colors = useThemeColors();
  const age = daysBetween(value, today);
  const canGoBack = age < oldestDays;
  const canGoForward = age > 0;
  const text = formatDateKey(value, today);

  return (
    <View style={styles.group}>
      <AppText variant="label">{label}</AppText>
      <View style={[styles.row, { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border }]}>
        <StepButton icon={ChevronLeft} label="Day before" disabled={!canGoBack} onPress={() => onChange(shiftDateKey(value, -1))} />
        <View style={styles.value} accessible accessibilityLabel={`${label}: ${text}`} accessibilityLiveRegion="polite">
          <CalendarDays size={18} color={colors.textMuted} />
          <AppText variant="label">{text}</AppText>
        </View>
        <StepButton icon={ChevronRight} label="Day after" disabled={!canGoForward} onPress={() => onChange(shiftDateKey(value, 1))} />
      </View>
      {age > 0 ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onChange(today)} style={styles.reset}>
          <AppText variant="caption" tone="primary">
            Back to today
          </AppText>
        </Pressable>
      ) : null}
      {error && (
        <AppText variant="caption" accessibilityRole="alert" style={{ color: colors.danger }}>
          {error}
        </AppText>
      )}
    </View>
  );
}

function StepButton({ icon: Icon, label, disabled, onPress }: { icon: typeof ChevronLeft; label: string; disabled: boolean; onPress: () => void }) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.step, { opacity: disabled ? 0.3 : pressed ? 0.6 : 1 }]}
    >
      <Icon size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 52,
  },
  value: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.sm,
  },
  step: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  reset: {
    alignSelf: "flex-start",
  },
});
