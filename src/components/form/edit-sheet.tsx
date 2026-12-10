import Check from "lucide-react-native/icons/check";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import X from "lucide-react-native/icons/x";
import type { PropsWithChildren } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText, Button, IconButton } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

type EditSheetProps = PropsWithChildren<{
  title: string;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
  canSave: boolean;
  error?: string;
  saveLabel?: string;
}>;

export function EditSheet({ title, onClose, onSave, saving, canSave, error, saveLabel = "Save changes", children }: EditSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.md, borderBottomColor: colors.border }]}>
        <IconButton icon={X} label="Close" onPress={onClose} />
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
        <View style={styles.topBarSpacer} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {children}
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg), borderTopColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        {error && (
          <View
            accessibilityRole="alert"
            style={[styles.error, { backgroundColor: withAlpha(colors.danger, 0.1), borderColor: withAlpha(colors.danger, 0.3) }]}
          >
            <CircleAlert size={18} color={colors.danger} />
            <AppText variant="caption" style={[styles.errorText, { color: colors.danger }]}>
              {error}
            </AppText>
          </View>
        )}
        <Button
          label={saving ? "Saving…" : saveLabel}
          icon={Check}
          size="lg"
          loading={saving}
          disabled={!canSave}
          onPress={onSave}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

type EditSectionProps = PropsWithChildren<{
  title: string;
  description?: string;
}>;

export function EditSection({ title, description, children }: EditSectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionLabel}>
        <AppText variant="heading">{title}</AppText>
        {description && (
          <AppText variant="caption" tone="secondary">
            {description}
          </AppText>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarSpacer: {
    width: 44,
  },
  content: {
    padding: Spacing.xl,
    gap: Spacing.xxl,
  },
  section: {
    gap: Spacing.md,
  },
  sectionLabel: {
    gap: Spacing.xxs,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  error: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  errorText: {
    flex: 1,
  },
});
