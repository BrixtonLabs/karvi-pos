import { useRouter } from "expo-router";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import { StyleSheet, View } from "react-native";

import { IconButton, Screen, ScreenHeader, Section } from "@/components/ui";
import { Spacing } from "@/constants/spacing";

import { ColorThemeSelector } from "./components/color-theme-selector";
import { DeveloperTools } from "./components/developer-tools";
import { NotificationSettings } from "./components/notification-settings";
import { ThemeSelector } from "./components/theme-selector";

export function SettingsScreen() {
  const router = useRouter();

  return (
    <Screen
      header={
        <View style={styles.header}>
          <IconButton icon={ChevronLeft} label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.navigate("/more"))} />
          <ScreenHeader title="Settings" subtitle="Preferences and app settings" />
        </View>
      }
    >
      <Section title="Color theme">
        <ColorThemeSelector />
      </Section>
      <Section title="Appearance">
        <ThemeSelector />
      </Section>
      <Section title="Notifications">
        <NotificationSettings />
      </Section>
      {__DEV__ && (
        <Section title="Developer">
          <DeveloperTools />
        </Section>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.lg,
    alignItems: "flex-start",
  },
});
