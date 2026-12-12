import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from "react";
import { Appearance, Platform, useColorScheme } from "react-native";

import type { ColorScheme, ColorTheme, ThemePreference } from "@/constants/colors";
import { loadColorTheme, loadThemePreference, saveColorTheme, saveThemePreference } from "@/lib/theme-storage";

export type { ColorScheme, ColorTheme, ThemePreference };

type ThemeContextValue = {
  preference: ThemePreference;
  colorScheme: ColorScheme;
  colorTheme: ColorTheme;
  setPreference: (preference: ThemePreference) => void;
  setColorTheme: (theme: ColorTheme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [preference, setPreferenceState] = useState<ThemePreference>(loadThemePreference);
  const [colorTheme, setColorThemeState] = useState<ColorTheme>(loadColorTheme);
  const systemScheme = useColorScheme();

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    saveThemePreference(next);
  }, []);

  const setColorTheme = useCallback((next: ColorTheme) => {
    setColorThemeState(next);
    saveColorTheme(next);
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;
    Appearance.setColorScheme(preference === "system" ? "unspecified" : preference);
  }, [preference]);

  const colorScheme: ColorScheme =
    preference === "system" ? (systemScheme === "dark" ? "dark" : "light") : preference;

  return <ThemeContext value={{ preference, colorScheme, colorTheme, setPreference, setColorTheme }}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const context = use(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
