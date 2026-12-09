import { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { Radius } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

export const INDICATOR_WIDTH = 56;
export const INDICATOR_HEIGHT = 32;

const SLIDE_SPRING = { damping: 20, stiffness: 220, mass: 0.8 };

type TabIndicatorProps = {
  activeIndex: number;
  tabWidth: number;
};

export function TabIndicator({ activeIndex, tabWidth }: TabIndicatorProps) {
  const colors = useThemeColors();
  const offset = useSharedValue(activeIndex * tabWidth);

  useEffect(() => {
    offset.set(withSpring(activeIndex * tabWidth, SLIDE_SPRING));
  }, [activeIndex, offset, tabWidth]);

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.get() + (tabWidth - INDICATOR_WIDTH) / 2 }],
  }));

  if (tabWidth === 0) return null;

  return <Animated.View style={[styles.indicator, { backgroundColor: colors.accent }, slideStyle]} />;
}

const styles = StyleSheet.create({
  indicator: {
    position: "absolute",
    top: 8,
    left: 0,
    width: INDICATOR_WIDTH,
    height: INDICATOR_HEIGHT,
    borderRadius: Radius.pill,
  },
});
