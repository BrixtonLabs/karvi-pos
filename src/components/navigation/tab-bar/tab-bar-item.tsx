import type { LucideIcon } from "lucide-react-native";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { FontFamily } from "@/constants/typography";
import { useThemeColors } from "@/hooks/use-theme-colors";

const ICON_SIZE = 22;
const ACTIVE_COLOR = "#FFFFFF";

type TabBarItemProps = {
  label: string;
  icon: LucideIcon;
  focused: boolean;
  onPress: () => void;
  onLongPress: () => void;
};

export function TabBarItem({ label, icon: Icon, focused, onPress, onLongPress }: TabBarItemProps) {
  const colors = useThemeColors();
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.set(withTiming(focused ? 1 : 0, { duration: 260 }));
  }, [focused, progress]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(progress.get(), [0, 1], [1, 1.06]) }],
  }));

  const activeIconStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const idleIconStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));

  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.get(), [0, 1], [colors.textMuted, ACTIVE_COLOR]),
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.item}
    >
      <Animated.View style={[styles.iconSlot, iconStyle]}>
        <Animated.View style={[styles.icon, idleIconStyle]}>
          <Icon size={ICON_SIZE} color={colors.textMuted} strokeWidth={2} />
        </Animated.View>
        <Animated.View style={[styles.icon, activeIconStyle]}>
          <Icon size={ICON_SIZE} color={ACTIVE_COLOR} strokeWidth={2.4} />
        </Animated.View>
        <View style={styles.iconSpacer} />
      </Animated.View>
      <Animated.Text
        numberOfLines={1}
        style={[styles.label, { fontFamily: focused ? FontFamily.semibold : FontFamily.medium }, labelStyle]}
      >
        {label}
      </Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    flex: 1,
    alignItems: "center",
    paddingTop: 12,
    paddingBottom: 8,
    paddingHorizontal: 6,
    gap: 4,
  },
  iconSlot: {
    alignItems: "center",
    justifyContent: "center",
  },
  icon: {
    position: "absolute",
  },
  iconSpacer: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  label: {
    fontSize: 11,
    lineHeight: 14,
  },
});
