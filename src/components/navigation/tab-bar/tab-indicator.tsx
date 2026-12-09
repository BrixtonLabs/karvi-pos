import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { Radius } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

export const INDICATOR_INSET = 4;

const SLIDE_SPRING = { damping: 20, stiffness: 220, mass: 0.8 };

type TabIndicatorProps = {
  activeIndex: number;
  tabWidth: number;
};

/** Primary-colored pill that sits behind the active tab's icon and label and slides between tabs. */
export function TabIndicator({ activeIndex, tabWidth }: TabIndicatorProps) {
  const colors = useThemeColors();
  const offset = useSharedValue(activeIndex * tabWidth);

  useEffect(() => {
    offset.set(withSpring(activeIndex * tabWidth, SLIDE_SPRING));
  }, [activeIndex, offset, tabWidth]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.get() + INDICATOR_INSET }],
  }));

  if (tabWidth === 0) return null;

  return (
    <Animated.View
      style={[
        styles.indicator,
        { width: tabWidth - INDICATOR_INSET * 2, backgroundColor: colors.primarySolid },
        slideStyle,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  indicator: {
    position: "absolute",
    top: INDICATOR_INSET,
    bottom: 0,
    left: 0,
    borderRadius: Radius.lg,
  },
});
