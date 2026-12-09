import type { LucideIcon } from "lucide-react-native";
import { useState, type ComponentProps } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { Radius, Spacing } from "@/constants/spacing";
import { FontFamily } from "@/constants/typography";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { AppText } from "./app-text";

type TextFieldProps = Omit<TextInputProps, "style" | "placeholderTextColor" | "selectionColor"> & {
  label: string;
  icon?: LucideIcon;
  error?: string;
  hint?: string;
  required?: boolean;
  /** Text shown after the input, e.g. "%". */
  suffix?: string;
  ref?: ComponentProps<typeof TextInput>["ref"];
};

export function TextField({ ref, label, icon: Icon, error, hint, required, suffix, onFocus, onBlur, ...inputProps }: TextFieldProps) {
  const colors = useThemeColors();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.primary : colors.border;

  return (
    <View style={styles.container}>
      <AppText variant="label">
        {label}
        {required ? <AppText variant="label" tone="primary"> *</AppText> : null}
      </AppText>
      <View
        style={[
          styles.inputRow,
          { backgroundColor: colors.surface, borderColor, borderWidth: focused || error ? 1.5 : StyleSheet.hairlineWidth },
        ]}
      >
        {Icon && <Icon size={18} color={focused ? colors.primary : colors.textMuted} />}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary}
          style={[styles.input, { color: colors.text }]}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...inputProps}
        />
        {suffix && (
          <AppText variant="label" tone="secondary">
            {suffix}
          </AppText>
        )}
      </View>
      {error ? (
        <AppText variant="caption" style={{ color: colors.danger }} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs + 2,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 50,
  },
  input: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
    paddingVertical: Spacing.md,
  },
});
