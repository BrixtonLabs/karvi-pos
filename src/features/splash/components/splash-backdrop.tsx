import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";

import { CitySkyline, Cloud, CornerBlob } from "@/components/illustrations";

import type { SplashLayout } from "../hooks/use-splash-layout";
import type { SplashProgress } from "../hooks/use-splash-sequence";

type SplashBackdropProps = {
  layout: SplashLayout;
  progress: SplashProgress;
};

export function SplashBackdrop({ layout, progress }: SplashBackdropProps) {
  const blobStyle = useAnimatedStyle(() => ({
    opacity: progress.markRise.get(),
    transform: [{ translateX: (progress.markRise.get() - 1) * 40 }],
  }));

  const skylineStyle = useAnimatedStyle(() => ({
    opacity: progress.scene.get(),
    transform: [{ translateY: (1 - progress.scene.get()) * 24 }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.blob, blobStyle]}>
        <CornerBlob width={layout.width * 0.72} />
      </Animated.View>

      <Animated.View style={[styles.skyline, { bottom: layout.hillsHeight - 8 }, skylineStyle]}>
        <View style={[styles.cloud, { left: layout.width * 0.06, bottom: layout.width * 0.3 }]}>
          <Cloud width={layout.width * 0.2} />
        </View>
        <View style={[styles.cloud, { right: layout.width * 0.04, bottom: layout.width * 0.38 }]}>
          <Cloud width={layout.width * 0.24} opacity={0.55} />
        </View>
        <CitySkyline width={layout.width} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  blob: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  skyline: {
    position: "absolute",
    left: 0,
    right: 0,
  },
  cloud: {
    position: "absolute",
  },
});
