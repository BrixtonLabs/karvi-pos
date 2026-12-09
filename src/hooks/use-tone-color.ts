import { withAlpha } from "@/lib/color";

import { useThemeColors } from "./use-theme-colors";

export type Tone = "primary" | "success" | "warning" | "danger" | "info";

export function useToneColor(tone: Tone) {
  const colors = useThemeColors();
  const foreground = colors[tone];
  const background = tone === "primary" ? colors.accent : withAlpha(foreground, 0.12);
  return { foreground, background };
}
