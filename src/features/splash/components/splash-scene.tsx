import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";

import { RollingHills, Storefront } from "@/components/illustrations";

import type { SplashLayout } from "../hooks/use-splash-layout";
import type { SplashProgress } from "../hooks/use-splash-sequence";
import { SplashLoader } from "./splash-loader";

type SplashSceneProps = {
  layout: SplashLayout;
  progress: SplashProgress;
};

export function SplashScene({ layout, progress }: SplashSceneProps) {
  const storefrontStyle = useAnimatedStyle(() => {
    const value = progress.scene.get();
    return {
      opacity: value,
      transform: [{ translateY: (1 - value) * 48 + progress.reveal.get() * 24 }, { scale: 0.94 + value * 0.06 }],
    };
  });

  const hillsStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.scene.get()) * layout.hillsHeight + progress.reveal.get() * 40 }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.storefront, { bottom: layout.storefrontBottom }, storefrontStyle]}>
        <Storefront width={layout.storefrontWidth} />
      </Animated.View>

      <Animated.View style={[styles.hills, { height: layout.hillsHeight }, hillsStyle]}>
        <RollingHills width={layout.width} height={layout.hillsHeight} />
        <View style={[styles.loader, { paddingTop: layout.hillsHeight * 0.38 }]}>
          <SplashLoader progress={progress.loader} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  storefront: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  hills: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  loader: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
  },
});
