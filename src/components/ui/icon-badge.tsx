import type { LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Radius } from "@/constants/spacing";
import { useToneColor, type Tone } from "@/hooks/use-tone-color";

type IconBadgeProps = {
  icon: LucideIcon;
  tone?: Tone;
  size?: number;
};

export function IconBadge({ icon: Icon, tone = "primary", size = 40 }: IconBadgeProps) {
  const { foreground, background } = useToneColor(tone);

  return (
    <View style={[styles.badge, { width: size, height: size, backgroundColor: background }]}>
      <Icon size={size * 0.5} color={foreground} strokeWidth={2.2} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.md,
  },
});
