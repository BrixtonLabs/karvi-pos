import { IllustrationColors } from "@/components/illustrations/palette";
import { Colors } from "@/constants/colors";
import type { ColorScheme } from "@/providers/theme-provider";

export const SPLASH_LOGO_WIDTH = 180;

export type SplashPalette = {
  background: string;
  /** Corner blob, clouds and skyline buildings. */
  backdrop: string;
  skylineWindow: string;
  wordmark: string;
};

// Backgrounds must match the native splash in app.json (expo-splash-screen `backgroundColor` / `dark.backgroundColor`)
// so the hand-off from the native splash to this animated one is seamless.
export const SplashColors: Record<ColorScheme, SplashPalette> = {
  light: {
    background: Colors.light.background,
    backdrop: IllustrationColors.peachLight,
    skylineWindow: IllustrationColors.cream,
    wordmark: Colors.light.primaryDark,
  },
  dark: {
    background: Colors.dark.background,
    backdrop: IllustrationColors.brownDeep,
    skylineWindow: IllustrationColors.peach,
    wordmark: Colors.dark.primaryDark,
  },
};

export const SPLASH_MESSAGE = "Loading your business...";

export const SplashTiming = {
  linesOut: 160,
  linesIn: 520,
  markPop: 220,
  markRiseDelay: 260,
  markRise: 700,
  titleDelay: 620,
  taglineDelay: 780,
  text: 520,
  sceneDelay: 720,
  scene: 820,
  loaderDelay: 1250,
  loader: 420,
  minimumDisplay: 2700,
  exit: 560,
} as const;
