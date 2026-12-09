export const Colors = {
  light: {
    primary: "#EA580C",
    primaryDark: "#713F12",
    primaryLight: "#FB923C",
    onPrimary: "#FFFFFF",
    // Solid orange that keeps white text readable (active tab pill).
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
} as const;

export type ThemeColors = { [K in keyof typeof Colors.light]: string };
