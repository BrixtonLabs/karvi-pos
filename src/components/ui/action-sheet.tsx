import type { LucideIcon } from "lucide-react-native";
import { Fragment, useEffect } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Radius, Spacing } from "@/constants/spacing";
import type { Tone } from "@/hooks/use-tone-color";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { useActionSheetStore } from "@/stores/action-sheet-store";

import { AppText } from "./app-text";
import { IconBadge } from "./icon-badge";
import { PressableScale } from "./pressable-scale";

export type ActionSheetAction = {
  key: string;
  label: string;
  description?: string;
  icon: LucideIcon;
  tone?: Tone;
  destructive?: boolean;
  onPress: () => void;
};

export function ActionSheetHost() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const sheet = useActionSheetStore((state) => state.sheet);
  const close = useActionSheetStore((state) => state.close);
  const open = sheet !== null;

  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [open, close]);

  const select = (action: ActionSheetAction) => {
    close();
    action.onPress();
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {sheet && (
        <>
          <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(180)}
            style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.shadow, 0.45) }]}
          >
            <Pressable accessibilityRole="button" accessibilityLabel="Close menu" style={StyleSheet.absoluteFill} onPress={close} />
          </Animated.View>
          <Animated.View
            entering={SlideInDown.duration(240)}
            exiting={SlideOutDown.duration(200)}
            style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + Spacing.lg }]}
          >
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            {sheet.header && <View style={[styles.header, { borderColor: colors.border }]}>{sheet.header}</View>}
            <View style={styles.actions}>
              {sheet.actions.map((action, index) => (
                <Fragment key={action.key}>
                  {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
                  <PressableScale
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    accessibilityHint={action.description}
                    pressedScale={0.98}
                    onPress={() => select(action)}
                    style={styles.row}
                  >
                    <IconBadge icon={action.icon} tone={action.destructive ? "danger" : (action.tone ?? "primary")} size={36} />
                    <View style={styles.text}>
                      <AppText variant="label" style={action.destructive ? { color: colors.danger } : undefined}>
                        {action.label}
                      </AppText>
                      {action.description && (
                        <AppText variant="caption" tone="secondary">
                          {action.description}
                        </AppText>
                      )}
                    </View>
                  </PressableScale>
                </Fragment>
              ))}
            </View>
            <PressableScale
              accessibilityRole="button"
              pressedScale={0.98}
              onPress={close}
              style={[styles.cancel, { backgroundColor: colors.surfaceSecondary }]}
            >
              <AppText variant="label">Cancel</AppText>
            </PressableScale>
          </Animated.View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: Radius.pill,
    marginBottom: Spacing.md,
  },
  header: {
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actions: {
    paddingVertical: Spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 48,
  },
  cancel: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    borderRadius: Radius.md,
    marginTop: Spacing.sm,
  },
});
