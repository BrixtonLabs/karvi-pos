import type { LucideIcon } from "lucide-react-native";
import { Fragment, useRef, type ReactNode } from "react";
import { Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Radius, Spacing } from "@/constants/spacing";
import type { Tone } from "@/hooks/use-tone-color";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";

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

type ActionSheetProps = {
  visible: boolean;
  actions: readonly ActionSheetAction[];
  header?: ReactNode;
  onClose: () => void;
};

export function ActionSheet({ visible, actions, header, onClose }: ActionSheetProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const pending = useRef<(() => void) | null>(null);

  const runPending = () => {
    const action = pending.current;
    pending.current = null;
    action?.();
  };

  const select = (action: ActionSheetAction) => {
    onClose();
    if (Platform.OS === "ios") {
      pending.current = action.onPress;
    } else {
      action.onPress();
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onDismiss={runPending}
    >
      <View style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colors.shadow, 0.45) }]}
          onPress={onClose}
        />
        <Animated.View
          entering={SlideInDown.duration(240)}
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, paddingBottom: insets.bottom + Spacing.lg },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          {header && <View style={[styles.header, { borderColor: colors.border }]}>{header}</View>}
          <View style={styles.actions}>
            {actions.map((action, index) => (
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
            onPress={onClose}
            style={[styles.cancel, { backgroundColor: colors.surfaceSecondary }]}
          >
            <AppText variant="label">Cancel</AppText>
          </PressableScale>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheet: {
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
