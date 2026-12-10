import { StyleSheet, View } from "react-native";

import { AppText, ChipGroup } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { Unit } from "@/domain/unit";
import { useThemeColors } from "@/hooks/use-theme-colors";

type ProductUnitSelectorProps = {
  value: string;
  units: Unit[];
  currentInactive?: { id: string; name: string } | null;
  error?: string;
  onChange: (unitId: string) => void;
};

function unitChipLabel(unit: Pick<Unit, "name" | "symbol">) {
  return unit.symbol.toLowerCase() === unit.name.toLowerCase() ? unit.name : `${unit.name} (${unit.symbol})`;
}

export function ProductUnitSelector({ value, units, currentInactive, error, onChange }: ProductUnitSelectorProps) {
  const colors = useThemeColors();
  const labels = new Map(units.map((unit) => [unit.id, unitChipLabel(unit)]));
  const options = units.map((unit) => unit.id);
  if (currentInactive && !labels.has(currentInactive.id)) {
    options.push(currentInactive.id);
    labels.set(currentInactive.id, `${currentInactive.name} (unavailable)`);
  }

  return (
    <View style={styles.group}>
      <AppText variant="label">
        Unit
        <AppText variant="label" tone="primary"> *</AppText>
      </AppText>
      <ChipGroup options={options} selected={value} labelFor={(option) => labels.get(option) ?? option} onSelect={onChange} />
      {error ? (
        <AppText variant="caption" style={{ color: colors.danger }}>
          {error}
        </AppText>
      ) : (
        <AppText variant="caption" tone="muted">
          How you sell this product, for example by piece or by kilogram.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.sm,
  },
});
