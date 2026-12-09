import { Tabs } from "expo-router/js-tabs";

import { TAB_ROUTES, TabBar } from "@/components/navigation/tab-bar";
import { useThemeColors } from "@/hooks/use-theme-colors";

export default function TabsLayout() {
  const colors = useThemeColors();

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: "shift",
        freezeOnBlur: true,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {TAB_ROUTES.map((route) => (
        <Tabs.Screen key={route.name} name={route.name} options={{ title: route.title }} />
      ))}
    </Tabs>
  );
}
