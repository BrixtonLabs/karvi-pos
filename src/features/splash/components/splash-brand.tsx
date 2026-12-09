import { StyleSheet, View } from "react-native";
import Animated, { interpolate, useAnimatedStyle } from "react-native-reanimated";

import { KarviMark, KarviWordmark } from "@/components/brand";

import type { SplashPalette } from "../constants";
import type { SplashLayout } from "../hooks/use-splash-layout";
import type { SplashProgress } from "../hooks/use-splash-sequence";

type SplashBrandProps = {
  layout: SplashLayout;
  progress: SplashProgress;
  palette: SplashPalette;
};

export function SplashBrand({ layout, progress, palette }: SplashBrandProps) {
  const markStyle = useAnimatedStyle(() => {
    const rise = progress.markRise.get();
    const exit = progress.reveal.get();
    return {
      transform: [
        { translateY: (1 - rise) * layout.markTravel },
        { scale: progress.markPop.get() * interpolate(exit, [0, 1], [1, 1.12]) },
      ],
    };
  });

  const titleStyle = useAnimatedStyle(() => ({
    opacity: progress.title.get(),
    transform: [{ translateY: (1 - progress.title.get()) * 16 }],
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: progress.tagline.get(),
    transform: [{ translateY: (1 - progress.tagline.get()) * 12 }],
  }));

  return (
    <View style={[styles.container, { top: layout.brandTop }]} pointerEvents="none">
      <Animated.View style={markStyle}>
        <KarviMark width={layout.markWidth} motion={progress.speedLines} />
      </Animated.View>
      <KarviWordmark color={palette.wordmark} titleStyle={titleStyle} taglineStyle={taglineStyle} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    gap: 12,
  },
});
