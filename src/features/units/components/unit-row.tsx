import ChevronRight from "lucide-react-native/icons/chevron-right";
import Lock from "lucide-react-native/icons/lock";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, IconBadge, PressableScale } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { UNIT_TYPE_LABELS, type UnitWithUsage } from "@/domain/unit";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { UNIT_TYPE_ICONS, unitTitle, unitUsageLabel } from "../unit-presentation";

type UnitRowProps = {
  unit: UnitWithUsage;
  onPress?: () => void;
  trailing?: ReactNode;
};

export function UnitRow({ unit, onPress, trailing }: UnitRowProps) {
  const colors = useThemeColors();
  const title = unitTitle(unit);

  const body = (
    <>
      <View style={unit.isActive ? undefined : styles.muted}>
        <IconBadge icon={UNIT_TYPE_ICONS[unit.unitType]} size={44} />
      </View>
      <View style={styles.text}>
        <AppText variant="label" numberOfLines={1} tone={unit.isActive ? "default" : "secondary"}>
          {title}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={1}>
          {UNIT_TYPE_LABELS[unit.unitType]} · {unitUsageLabel(unit.productCount)}
        </AppText>
      </View>
      {trailing ?? (unit.isDefault ? <Lock size={16} color={colors.textMuted} /> : <ChevronRight size={18} color={colors.textMuted} />)}
    </>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={`${title}, built-in unit`} style={styles.row}>
        {body}
      </View>
    );
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${title}${unit.isActive ? "" : ", archived"}`}
      accessibilityHint="Opens the unit to edit it"
      pressedScale={0.98}
      onPress={onPress}
      style={styles.row}
    >
      {body}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  muted: {
    opacity: 0.5,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
});
