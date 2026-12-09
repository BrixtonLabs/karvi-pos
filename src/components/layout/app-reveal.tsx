import type { PropsWithChildren } from "react";
import { StyleSheet } from "react-native";
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from "react-native-reanimated";

type AppRevealProps = PropsWithChildren<{
  progress: SharedValue<number>;
}>;

export function AppReveal({ progress, children }: AppRevealProps) {
  const revealStyle = useAnimatedStyle(() => {
    const value = progress.get();
    return {
      opacity: value,
      transform: [{ scale: interpolate(value, [0, 1], [0.94, 1]) }],
    };
  });

  return <Animated.View style={[styles.container, revealStyle]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
