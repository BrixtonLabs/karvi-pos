import { Children, type PropsWithChildren, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

const STAGGER_MS = 50;

type ScreenProps = PropsWithChildren<{
  header?: ReactNode;
}>;

export function Screen({ header, children }: ScreenProps) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        {[header, ...Children.toArray(children)].filter(Boolean).map((child, index) => (
          <Animated.View key={index} entering={FadeInDown.delay(index * STAGGER_MS).duration(360)}>
            {child}
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.xxl,
  },
});
