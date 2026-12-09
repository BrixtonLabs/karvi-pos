import { Bell } from "lucide-react-native";

import { IconButton, ScreenHeader } from "@/components/ui";
import { formatToday, greetingFor } from "@/lib/format";

export function HomeHeader() {
  return (
    <ScreenHeader
      eyebrow={greetingFor()}
      title="Your Business"
      subtitle={formatToday()}
      action={<IconButton icon={Bell} label="Notifications" />}
    />
  );
}
