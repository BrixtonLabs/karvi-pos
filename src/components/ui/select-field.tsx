import type { LucideIcon } from "lucide-react-native";
import Check from "lucide-react-native/icons/check";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import X from "lucide-react-native/icons/x";
import { useState } from "react";
import { Modal, Pressable, SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

import { AppText } from "./app-text";
import { IconButton } from "./icon-button";
import { PressableScale } from "./pressable-scale";
import { SearchField } from "./search-field";

export type SelectOption = { value: string; label: string };

export type SelectGroup = { title: string; options: readonly SelectOption[] };

type SelectFieldProps = {
  label: string;
  value: string;
  groups: readonly SelectGroup[];
  onSelect: (value: string) => void;
  onBlur?: () => void;
  icon?: LucideIcon;
  placeholder?: string;
  searchPlaceholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
};

export function SelectField({
  label,
  value,
  groups,
  onSelect,
  onBlur,
  icon: Icon,
  placeholder = "Choose",
  searchPlaceholder = "Search",
  required,
  error,
  hint,
}: SelectFieldProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = groups.flatMap((group) => group.options).find((option) => option.value === value);
  const term = query.trim().toLowerCase();
  const sections = groups
    .map((group) => ({ title: group.title, data: group.options.filter((option) => !term || option.label.toLowerCase().includes(term)) }))
    .filter((section) => section.data.length > 0);

  const close = () => {
    setOpen(false);
    setQuery("");
    onBlur?.();
  };

  const choose = (option: SelectOption) => {
    onSelect(option.value);
    close();
  };

  return (
    <View style={styles.container}>
      <AppText variant="label">
        {label}
        {required ? <AppText variant="label" tone="primary"> *</AppText> : null}
      </AppText>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${selected?.label ?? "not chosen"}`}
        accessibilityHint="Opens a list to choose from"
        pressedScale={0.99}
        onPress={() => setOpen(true)}
        style={[
          styles.field,
          { backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border, borderWidth: error ? 1.5 : StyleSheet.hairlineWidth },
        ]}
      >
        {Icon && <Icon size={18} color={colors.textMuted} />}
        <AppText style={styles.value} tone={selected ? "default" : "muted"} numberOfLines={1}>
          {selected?.label ?? placeholder}
        </AppText>
        <ChevronDown size={18} color={colors.textMuted} />
      </PressableScale>
      {error ? (
        <AppText variant="caption" style={{ color: colors.danger }} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}

      <Modal visible={open} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
        <View style={styles.backdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close list"
            style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.shadow, 0.45) }]}
            onPress={close}
          />
          <View
            accessibilityViewIsModal
            style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, Spacing.lg), maxHeight: "85%" }]}
          >
            <View style={styles.header}>
              <AppText variant="heading" accessibilityRole="header" style={styles.flex}>
                {label}
              </AppText>
              <IconButton icon={X} label="Close" onPress={close} />
            </View>
            <SearchField placeholder={searchPlaceholder} value={query} onChangeText={setQuery} />
            <SectionList
              sections={sections}
              keyExtractor={(option) => option.value}
              keyboardShouldPersistTaps="handled"
              stickySectionHeadersEnabled={false}
              renderSectionHeader={({ section }) => (
                <AppText variant="caption" tone="secondary" style={styles.sectionTitle}>
                  {section.title}
                </AppText>
              )}
              renderItem={({ item }) => {
                const active = item.value === value;
                return (
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    pressedScale={0.98}
                    onPress={() => choose(item)}
                    style={styles.option}
                  >
                    <AppText variant={active ? "label" : "body"} tone={active ? "primary" : "default"} style={styles.flex}>
                      {item.label}
                    </AppText>
                    {active && <Check size={18} color={colors.primary} />}
                  </PressableScale>
                );
              }}
              ListEmptyComponent={
                <AppText tone="muted" style={styles.empty}>
                  Nothing matches &quot;{query.trim()}&quot;.
                </AppText>
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs + 2,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 50,
  },
  value: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
    gap: Spacing.md,
    padding: Spacing.xl,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
  },
  flex: {
    flex: 1,
  },
  sectionTitle: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  empty: {
    paddingVertical: Spacing.lg,
  },
});
