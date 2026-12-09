import Bell from "lucide-react-native/icons/bell";

import { IconButton, ScreenHeader } from "@/components/ui";
import { useActiveBusiness } from "@/hooks/use-active-business";
import { formatToday } from "@/lib/format";

export function HomeHeader() {
  const { business } = useActiveBusiness();

  return (
    <ScreenHeader
      eyebrow="Welcome back"
      title={business?.name ?? "Your Business"}
      subtitle={formatToday()}
      action={<IconButton icon={Bell} label="Notifications" />}
    />
  );
}
