import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { TabBarItem } from "./tab-bar-item";
import { TabIndicator } from "./tab-indicator";
import { findTabRoute } from "./tab-routes";

export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const colors = useThemeColors();
  const [tabWidth, setTabWidth] = useState(0);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          shadowColor: colors.shadow,
          paddingBottom: Math.max(insets.bottom, Spacing.md),
        },
      ]}
    >
      <View
        style={styles.row}
        onLayout={(event) => setTabWidth(event.nativeEvent.layout.width / state.routes.length)}
      >
        <TabIndicator activeIndex={state.index} tabWidth={tabWidth} />
        {state.routes.map((route, index) => {
          const config = findTabRoute(route.name);
          if (!config) return null;

          const focused = state.index === index;
          const label = descriptors[route.key]?.options.title ?? config.title;

          const handlePress = () => {
            const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };

          const handleLongPress = () => {
            emitter.emit({ type: "tabLongPress", target: route.key });
          };

          return (
            <TabBarItem
              key={route.key}
              label={label}
              icon={config.icon}
              focused={focused}
              onPress={handlePress}
              onLongPress={handleLongPress}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  row: {
    flexDirection: "row",
  },
});
