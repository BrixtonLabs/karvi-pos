import * as SplashScreen from "expo-splash-screen";
import { useCallback, useRef } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";

import { SplashBackdrop } from "./components/splash-backdrop";
import { SplashBrand } from "./components/splash-brand";
import { SplashScene } from "./components/splash-scene";
import { useTheme } from "@/providers/theme-provider";

import { SplashColors } from "./constants";
import { useSplashLayout } from "./hooks/use-splash-layout";
import { useSplashSequence } from "./hooks/use-splash-sequence";

type AnimatedSplashProps = {
  isReady: boolean;
  reveal: SharedValue<number>;
  onFinish: () => void;
};

export function AnimatedSplash({ isReady, reveal, onFinish }: AnimatedSplashProps) {
  const layout = useSplashLayout();
  const { colorScheme } = useTheme();
  const palette = SplashColors[colorScheme];
  const { start, progress } = useSplashSequence({ isReady, reveal, onFinish });
  const started = useRef(false);

  const handleLayout = useCallback(() => {
    if (started.current) return;
    started.current = true;
    SplashScreen.hide();
    start();
  }, [start]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: 1 - reveal.get(),
  }));

  return (
    <Animated.View style={[styles.container, { backgroundColor: palette.background }, containerStyle]} onLayout={handleLayout} pointerEvents="none">
      <SplashBackdrop layout={layout} progress={progress} palette={palette} />
      <SplashScene layout={layout} progress={progress} />
      <SplashBrand layout={layout} progress={progress} palette={palette} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    overflow: "hidden",
  },
});
