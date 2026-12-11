import Bell from "lucide-react-native/icons/bell";
import BellOff from "lucide-react-native/icons/bell-off";
import BellRing from "lucide-react-native/icons/bell-ring";
import { useCallback, useEffect, useState } from "react";
import { Alert, AppState, Linking, View } from "react-native";

import { MenuItem } from "@/components/ui";
import {
  getNotificationAccess,
  LOW_STOCK_CHANNEL_ID,
  requestNotificationAccess,
  showNotification,
  type NotificationAccess,
} from "@/lib/notifications";

const SUBTITLES: Record<NotificationAccess, string> = {
  granted: "On. Karvi alerts you when a product runs low.",
  undetermined: "Off. Tap to allow low stock alerts on this device.",
  blocked: "Blocked. Tap to open your device settings and allow them.",
};

export function NotificationSettings() {
  const [access, setAccess] = useState<NotificationAccess | null>(null);

  const refresh = useCallback(() => {
    getNotificationAccess().then(setAccess, () => setAccess(null));
  }, []);

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const onPress = async () => {
    try {
      if (access === "blocked" || access === "granted") await Linking.openSettings();
      else setAccess(await requestNotificationAccess());
    } catch (error) {
      Alert.alert("Couldn't change notifications", error instanceof Error ? error.message : String(error));
    }
  };

  const sendTest = async () => {
    try {
      const shown = await showNotification({
        id: "test-notification",
        title: "Karvi notifications are working",
        body: "You'll get an alert like this when a product reaches its low stock level.",
        channelId: LOW_STOCK_CHANNEL_ID,
      });
      refresh();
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
        title="Low stock notifications"
        subtitle={access ? SUBTITLES[access] : "Checking…"}
        icon={access === "granted" ? Bell : BellOff}
        tone={access === "granted" ? "success" : "warning"}
        onPress={onPress}
      />
      <MenuItem
        title="Send a test notification"
        subtitle="Check that alerts show up on this device"
        icon={BellRing}
        tone="info"
        onPress={sendTest}
      />
    </View>
  );
}
