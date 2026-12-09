import { StyleSheet, Text } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";

import { LoadingSpinner } from "@/components/feedback/loading-spinner";
import { Colors } from "@/constants/colors";
import { FontFamily } from "@/constants/typography";

import { SPLASH_MESSAGE } from "../constants";

type SplashLoaderProps = {
  progress: SharedValue<number>;
};

export function SplashLoader({ progress }: SplashLoaderProps) {
  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 8 }],
  }));

  return (
    <Animated.View style={[styles.container, style]}>
      <LoadingSpinner size={26} color={Colors.light.surface} />
      <Text style={styles.message}>{SPLASH_MESSAGE}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 10,
  },
  message: {
    color: Colors.light.surface,
    fontFamily: FontFamily.medium,
    fontSize: 14,
    letterSpacing: 0.2,
  },
});
