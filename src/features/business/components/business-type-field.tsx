import { StyleSheet, View } from "react-native";
import { useController, useFormContext, type FieldPathByValue, type FieldValues } from "react-hook-form";

import { AppText } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { BusinessType } from "@/domain/business-type";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { BUSINESS_TYPE_OPTIONS } from "../business-type-options";

import { BusinessTypeCard } from "./business-type-card";

type BusinessTypeFieldProps<T extends FieldValues> = {
  name: FieldPathByValue<T, BusinessType | undefined>;
  hint?: string;
};

export function BusinessTypeField<T extends FieldValues = FieldValues>({ name, hint }: BusinessTypeFieldProps<T>) {
  const colors = useThemeColors();
  const { control } = useFormContext<T>();
  const { field, fieldState } = useController({ control, name });

  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel="Business type">
      <AppText variant="label">
        Business type
        <AppText variant="label" tone="primary"> *</AppText>
      </AppText>
      {hint && (
        <AppText variant="caption" tone="secondary">
          {hint}
        </AppText>
      )}
      <View style={styles.grid}>
        {BUSINESS_TYPE_OPTIONS.map((option) => (
          <View key={option.value} style={styles.gridItem}>
            <BusinessTypeCard
              option={option}
              selected={field.value === option.value}
              onSelect={() => {
                field.onChange(option.value);
                field.onBlur();
              }}
            />
          </View>
        ))}
      </View>
      {fieldState.error && (
        <AppText variant="caption" style={{ color: colors.danger }}>
          {fieldState.error.message}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.md,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -Spacing.xs - 1,
    rowGap: Spacing.sm + 2,
  },
  gridItem: {
    width: "50%",
    paddingHorizontal: Spacing.xs + 1,
  },
});
