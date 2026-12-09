import DatabaseZap from "lucide-react-native/icons/database-zap";
import { Alert } from "react-native";

import { MenuItem } from "@/components/ui";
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

  return (
    <MenuItem
      title="Reset onboarding"
      subtitle="Wipe local data and start setup again"
      icon={DatabaseZap}
      tone="danger"
      onPress={confirmReset}
    />
  );
}
