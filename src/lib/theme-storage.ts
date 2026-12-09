import Storage from "expo-sqlite/kv-store";

import type { ThemePreference } from "@/providers/theme-provider";

const THEME_KEY = "theme-preference";

function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

export function loadThemePreference(): ThemePreference {
  try {
    const value = Storage.getItemSync(THEME_KEY);
    return isThemePreference(value) ? value : "system";
  } catch {
    return "system";
  }
}

export function saveThemePreference(preference: ThemePreference): void {
  try {
    Storage.setItemSync(THEME_KEY, preference);
  } catch {
  }
}
