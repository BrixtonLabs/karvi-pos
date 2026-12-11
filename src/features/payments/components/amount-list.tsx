import type { LucideIcon } from "lucide-react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { Fragment } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, Card, IconBadge, PressableScale } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { Tone } from "@/hooks/use-tone-color";
import { useThemeColors } from "@/hooks/use-theme-colors";

export type AmountRow = {
  key: string;
  label: string;
  caption?: string;
  amount: string;
  icon: LucideIcon;
  tone?: Tone;
  negative?: boolean;
  onPress?: () => void;
  hint?: string;
};

export function AmountList({ rows }: { rows: readonly AmountRow[] }) {
  const colors = useThemeColors();

  return (
    <Card style={styles.list}>
      {rows.map((row, index) => {
        const body = (
          <>
            <IconBadge icon={row.icon} tone={row.tone} size={40} />
            <View style={styles.text}>
              <AppText variant="label" numberOfLines={1}>
                {row.label}
              </AppText>
              {row.caption && (
                <AppText variant="caption" tone="secondary" numberOfLines={1}>
                  {row.caption}
                </AppText>
              )}
            </View>
            <AppText variant="label" style={row.negative ? { color: colors.danger } : undefined}>
              {row.amount}
            </AppText>
            {row.onPress && <ChevronRight size={18} color={colors.textMuted} />}
          </>
        );
        const label = `${row.label}${row.caption ? `, ${row.caption}` : ""}, ${row.amount}`;

        return (
          <Fragment key={row.key}>
            {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            {row.onPress ? (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityHint={row.hint}
                pressedScale={0.98}
                onPress={row.onPress}
                style={styles.row}
              >
                {body}
              </PressableScale>
            ) : (
              <View accessible accessibilityLabel={label} style={styles.row}>
                {body}
              </View>
            )}
          </Fragment>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingVertical: Spacing.xs,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 40 + Spacing.md,
  },
});
