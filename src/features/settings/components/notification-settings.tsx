import Bell from "lucide-react-native/icons/bell";
import BellOff from "lucide-react-native/icons/bell-off";
import { useCallback, useEffect, useState } from "react";
import { Alert, AppState, Linking } from "react-native";

import { MenuItem } from "@/components/ui";
import { getNotificationAccess, requestNotificationAccess, type NotificationAccess } from "@/lib/notifications";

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

  return (
    <MenuItem
      title="Low stock notifications"
      subtitle={access ? SUBTITLES[access] : "Checking…"}
      icon={access === "granted" ? Bell : BellOff}
      tone={access === "granted" ? "success" : "warning"}
      onPress={onPress}
    />
  );
}
