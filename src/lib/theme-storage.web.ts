import type { ThemePreference } from "@/providers/theme-provider";

const THEME_KEY = "theme-preference";

function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

export function loadThemePreference(): ThemePreference {
  try {
    if (typeof window === "undefined") return "system";
    const value = window.localStorage.getItem(THEME_KEY);
    return isThemePreference(value) ? value : "system";
  } catch {
    return "system";
  }
}

export function saveThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_KEY, preference);
  } catch {
  }
}
