import type { PropsWithChildren, ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { OnboardingProgress } from "./onboarding-progress";

type OnboardingScaffoldProps = PropsWithChildren<{
  step: number;
  totalSteps: number;
  title: string;
  subtitle: string;
  /** Rendered above the scroll area (e.g. a back button). */
  topAction?: ReactNode;
  /** Pinned below the scrolling content, above the keyboard. */
  footer: ReactNode;
}>;

/**
 * Shared layout for onboarding steps: a keyboard-aware scrolling form with a pinned footer.
 * `behavior="padding"` on both platforms because Android apps are edge-to-edge and the
 * window no longer resizes for the keyboard.
 */
export function OnboardingScaffold({ step, totalSteps, title, subtitle, topAction, footer, children }: OnboardingScaffoldProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.lg }]}
      >
        {topAction}
        <OnboardingProgress step={step} total={totalSteps} />
        <View style={styles.heading}>
          <AppText variant="display" accessibilityRole="header">
            {title}
          </AppText>
          <AppText tone="secondary">{subtitle}</AppText>
        </View>
        {children}
      </ScrollView>
      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, Spacing.lg), backgroundColor: colors.background, borderTopColor: colors.border },
        ]}
      >
        {footer}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
    gap: Spacing.xxl,
  },
  heading: {
    gap: Spacing.xs,
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
