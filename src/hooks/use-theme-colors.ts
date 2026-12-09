import { Colors, type ThemeColors } from "@/constants/colors";
import { useTheme } from "@/providers/theme-provider";

export function useThemeColors(): ThemeColors {
  const { colorScheme } = useTheme();
  return Colors[colorScheme];
}
