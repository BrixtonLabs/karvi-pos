import { themeColors, type ThemeColors } from "@/constants/colors";
import { useTheme } from "@/providers/theme-provider";

export function useThemeColors(): ThemeColors {
  const { colorTheme, colorScheme } = useTheme();
  return themeColors(colorTheme, colorScheme);
}
