export const Themes = {
  orange: {
    light: {
      primary: "#EA580C",
      primaryDark: "#713F12",
      primaryLight: "#FB923C",
      onPrimary: "#FFFFFF",
      primarySolid: "#EA580C",
      accent: "#FFF0DF",

      background: "#FFFAF5",
      surface: "#FFFFFF",
      surfaceSecondary: "#FFF0DF",

      text: "#292524",
      textSecondary: "#78716C",
      textMuted: "#A8A29E",

      border: "#F0E5D8",
      shadow: "#292524",

      success: "#16A34A",
      warning: "#D97706",
      danger: "#DC2626",
      info: "#2563EB",
    },

    dark: {
      primary: "#FB923C",
      primaryDark: "#FDBA74",
      primaryLight: "#EA580C",
      onPrimary: "#1C1917",
      primarySolid: "#EA580C",
      accent: "#45230F",

      background: "#1C1917",
      surface: "#292524",
      surfaceSecondary: "#3A302A",

      text: "#FAFAF9",
      textSecondary: "#D6D3D1",
      textMuted: "#A8A29E",

      border: "#44403C",
      shadow: "#000000",

      success: "#4ADE80",
      warning: "#FBBF24",
      danger: "#F87171",
      info: "#60A5FA",
    },
  },

  green: {
    light: {
      primary: "#16A34A",
      primaryDark: "#14532D",
      primaryLight: "#4ADE80",
      onPrimary: "#FFFFFF",
      primarySolid: "#16A34A",
      accent: "#DCFCE7",

      background: "#F7FCF8",
      surface: "#FFFFFF",
      surfaceSecondary: "#ECFDF3",

      text: "#172B1D",
      textSecondary: "#52665A",
      textMuted: "#84948A",

      border: "#DCE9DF",
      shadow: "#172B1D",

      success: "#15803D",
      warning: "#D97706",
      danger: "#DC2626",
      info: "#2563EB",
    },

    dark: {
      primary: "#4ADE80",
      primaryDark: "#86EFAC",
      primaryLight: "#16A34A",
      onPrimary: "#052E16",
      primarySolid: "#16A34A",
      accent: "#123B25",

      background: "#101C14",
      surface: "#1B2A20",
      surfaceSecondary: "#263B2D",

      text: "#F0FDF4",
      textSecondary: "#D1E7D8",
      textMuted: "#91A99A",

      border: "#354A3B",
      shadow: "#000000",

      success: "#4ADE80",
      warning: "#FBBF24",
      danger: "#F87171",
      info: "#60A5FA",
    },
  },

  blue: {
    light: {
      primary: "#2563EB",
      primaryDark: "#1E3A8A",
      primaryLight: "#60A5FA",
      onPrimary: "#FFFFFF",
      primarySolid: "#2563EB",
      accent: "#DBEAFE",

      background: "#F7FAFF",
      surface: "#FFFFFF",
      surfaceSecondary: "#EFF6FF",

      text: "#172554",
      textSecondary: "#64748B",
      textMuted: "#94A3B8",

      border: "#DBE5F2",
      shadow: "#172554",

      success: "#16A34A",
      warning: "#D97706",
      danger: "#DC2626",
      info: "#2563EB",
    },

    dark: {
      primary: "#60A5FA",
      primaryDark: "#93C5FD",
      primaryLight: "#2563EB",
      onPrimary: "#0C1E3D",
      primarySolid: "#2563EB",
      accent: "#172E52",

      background: "#101827",
      surface: "#1E293B",
      surfaceSecondary: "#293B55",

      text: "#F8FAFC",
      textSecondary: "#CBD5E1",
      textMuted: "#94A3B8",

      border: "#334155",
      shadow: "#000000",

      success: "#4ADE80",
      warning: "#FBBF24",
      danger: "#F87171",
      info: "#60A5FA",
    },
  },
} as const;

export type ColorTheme = keyof typeof Themes;
export type ColorScheme = "light" | "dark";
export type ThemePreference = ColorScheme | "system";
export type ThemeColors = { [K in keyof typeof Themes.orange.light]: string };

export const COLOR_THEMES = ["orange", "green", "blue"] as const satisfies readonly ColorTheme[];
export const THEME_PREFERENCES = ["light", "dark", "system"] as const satisfies readonly ThemePreference[];

export const DEFAULT_COLOR_THEME: ColorTheme = "orange";
export const DEFAULT_THEME_PREFERENCE: ThemePreference = "system";

export const COLOR_THEME_LABELS: Record<ColorTheme, string> = {
  orange: "Orange",
  green: "Green",
  blue: "Blue",
};

export const Colors = Themes[DEFAULT_COLOR_THEME];

export function isColorTheme(value: unknown): value is ColorTheme {
  return (COLOR_THEMES as readonly unknown[]).includes(value);
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return (THEME_PREFERENCES as readonly unknown[]).includes(value);
}

export function themeColors(theme: ColorTheme, scheme: ColorScheme): ThemeColors {
  return Themes[theme][scheme];
}
