import Constants from "expo-constants";
import { StyleSheet } from "react-native";

import { AppText } from "@/components/ui";
import { Brand } from "@/constants/brand";

export function AppFooter() {
  const version = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <AppText variant="caption" tone="muted" style={styles.footer}>
      {`${Brand.name} v${version} · ${Brand.tagline}`}
    </AppText>
  );
}

const styles = StyleSheet.create({
  footer: {
    textAlign: "center",
  },
});
