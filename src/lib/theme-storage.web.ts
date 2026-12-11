import {
  DEFAULT_COLOR_THEME,
  DEFAULT_THEME_PREFERENCE,
  isColorTheme,
  isThemePreference,
  type ColorTheme,
  type ThemePreference,
} from "@/constants/colors";

const THEME_KEY = "theme-preference";
const COLOR_THEME_KEY = "color-theme";

function read(key: string): string | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch (error) {
    console.warn("[theme] Could not save the preference", error);
  }
}

export function loadThemePreference(): ThemePreference {
  const value = read(THEME_KEY);
  return isThemePreference(value) ? value : DEFAULT_THEME_PREFERENCE;
}

export function saveThemePreference(preference: ThemePreference): void {
  write(THEME_KEY, preference);
}

export function loadColorTheme(): ColorTheme {
  const value = read(COLOR_THEME_KEY);
  return isColorTheme(value) ? value : DEFAULT_COLOR_THEME;
}

export function saveColorTheme(theme: ColorTheme): void {
  write(COLOR_THEME_KEY, theme);
}
