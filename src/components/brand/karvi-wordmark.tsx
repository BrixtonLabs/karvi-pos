import type { ComponentProps } from "react";
import { StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import { Brand } from "@/constants/brand";
import { Colors } from "@/constants/colors";
import { FontFamily } from "@/constants/typography";

type AnimatedTextStyle = ComponentProps<typeof Animated.Text>["style"];

type KarviWordmarkProps = {
  size?: keyof typeof sizes;
  color?: string;
  showTagline?: boolean;
  titleStyle?: AnimatedTextStyle;
  taglineStyle?: AnimatedTextStyle;
};

const sizes = {
  md: { title: 32, tagline: 14, gap: 2 },
  lg: { title: 56, tagline: 18, gap: 4 },
} as const;

export function KarviWordmark({
  size = "lg",
  color = Colors.light.primaryDark,
  showTagline = true,
  titleStyle,
  taglineStyle,
}: KarviWordmarkProps) {
  const scale = sizes[size];

  return (
    <View style={[styles.container, { gap: scale.gap }]}>
      <Animated.Text
        style={[
          styles.title,
          { color, fontSize: scale.title, lineHeight: scale.title * 1.15 },
          titleStyle,
        ]}
      >
        {Brand.name}
      </Animated.Text>
      {showTagline && (
        <Animated.Text style={[styles.tagline, { color, fontSize: scale.tagline }, taglineStyle]}>
          {Brand.tagline}
        </Animated.Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
  },
  title: {
    fontFamily: FontFamily.extrabold,
    letterSpacing: -1.5,
  },
  tagline: {
    fontFamily: FontFamily.medium,
    letterSpacing: 0.2,
  },
});
