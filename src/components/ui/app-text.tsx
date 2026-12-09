import { StyleSheet, Text, type TextProps } from "react-native";

import { FontFamily } from "@/constants/typography";
import { useThemeColors } from "@/hooks/use-theme-colors";

const variants = StyleSheet.create({
  display: { fontFamily: FontFamily.extrabold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  title: { fontFamily: FontFamily.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  heading: { fontFamily: FontFamily.semibold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: FontFamily.regular, fontSize: 15, lineHeight: 21 },
  label: { fontFamily: FontFamily.semibold, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: FontFamily.medium, fontSize: 12, lineHeight: 16 },
});

type TextTone = "default" | "secondary" | "muted" | "primary" | "inverse";

type AppTextProps = TextProps & {
  variant?: keyof typeof variants;
  tone?: TextTone;
};

export function AppText({ variant = "body", tone = "default", style, ...rest }: AppTextProps) {
  const colors = useThemeColors();
  const toneColor: Record<TextTone, string> = {
    default: colors.text,
    secondary: colors.textSecondary,
    muted: colors.textMuted,
    primary: colors.primary,
    inverse: colors.onPrimary,
  };

  return <Text style={[variants[variant], { color: toneColor[tone] }, style]} {...rest} />;
}
