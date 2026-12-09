import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from "react";
import { Appearance, Platform, useColorScheme } from "react-native";

import { loadThemePreference, saveThemePreference } from "@/lib/theme-storage";

export type ThemePreference = "light" | "dark" | "system";
export type ColorScheme = "light" | "dark";

type ThemeContextValue = {
  preference: ThemePreference;
  colorScheme: ColorScheme;
  setPreference: (preference: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [preference, setPreferenceState] = useState<ThemePreference>(loadThemePreference);
  const systemScheme = useColorScheme();

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    saveThemePreference(next);
  }, []);

  // On native, also override the OS-level appearance so native UI
  // (alerts, keyboard, date pickers) matches. react-native-web has no override.
  useEffect(() => {
    if (Platform.OS === "web") return;
    Appearance.setColorScheme(preference === "system" ? "unspecified" : preference);
  }, [preference]);

  const colorScheme: ColorScheme =
    preference === "system" ? (systemScheme === "dark" ? "dark" : "light") : preference;

  return <ThemeContext value={{ preference, colorScheme, setPreference }}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const context = use(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
