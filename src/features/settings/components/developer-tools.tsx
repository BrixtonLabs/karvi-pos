import BellRing from "lucide-react-native/icons/bell-ring";
import DatabaseZap from "lucide-react-native/icons/database-zap";
import { Alert, Linking, View } from "react-native";

import { MenuItem } from "@/components/ui";
import { LOW_STOCK_CHANNEL_ID, showNotification } from "@/lib/notifications";
import { useAppStore } from "@/stores/app-store";

export function DeveloperTools() {
  const resetLocalData = useAppStore((state) => state.resetLocalData);

  const confirmReset = () =>
    Alert.alert(
      "Reset onboarding?",
      "This deletes every business, category and unit stored on this device and restarts onboarding.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: () => {
            resetLocalData().catch((error: unknown) => {
              Alert.alert("Reset failed", error instanceof Error ? error.message : String(error));
            });
          },
        },
      ],
    );

  const sendTestNotification = async () => {
    try {
      const shown = await showNotification({
        id: "test-notification",
        title: "Karvi notifications are working",
        body: "You'll get an alert like this when a product reaches its low stock level.",
        channelId: LOW_STOCK_CHANNEL_ID,
      });
      if (!shown) {
        Alert.alert("Notifications are off", "Allow notifications for Karvi in your device settings, then try again.", [
          { text: "Cancel", style: "cancel" },
          { text: "Open settings", onPress: () => void Linking.openSettings() },
        ]);
      }
    } catch (error) {
      Alert.alert("Couldn't send the test notification", error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <View>
      <MenuItem
        title="Send a test notification"
        subtitle="Check that alerts show up on this device"
        icon={BellRing}
        tone="info"
        onPress={sendTestNotification}
      />
      <MenuItem
        title="Reset onboarding"
        subtitle="Wipe local data and start setup again"
        icon={DatabaseZap}
        tone="danger"
        onPress={confirmReset}
      />
    </View>
  );
}
