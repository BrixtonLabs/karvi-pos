import ChevronRight from "lucide-react-native/icons/chevron-right";
import Landmark from "lucide-react-native/icons/landmark";
import { Fragment, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, Card, IconBadge, PressableScale } from "@/components/ui";
import { Spacing } from "@/constants/spacing";
import type { Bank } from "@/domain/payment";
import { useThemeColors } from "@/hooks/use-theme-colors";

type BankListProps = {
  banks: readonly Bank[];
  onPress: (bank: Bank) => void;
  renderTrailing?: (bank: Bank) => ReactNode;
};

export function BankList({ banks, onPress, renderTrailing }: BankListProps) {
  const colors = useThemeColors();

  return (
    <Card style={styles.list}>
      {banks.map((bank, index) => (
        <Fragment key={bank.id}>
          {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`${bank.name}${bank.accountNumber ? `, account ${bank.accountNumber}` : ""}${bank.isActive ? "" : ", archived"}`}
            accessibilityHint="Opens the bank to edit it"
            pressedScale={0.98}
            onPress={() => onPress(bank)}
            style={styles.row}
          >
            <View style={bank.isActive ? undefined : styles.muted}>
              <IconBadge icon={Landmark} size={44} />
            </View>
            <View style={styles.text}>
              <AppText variant="label" numberOfLines={1} tone={bank.isActive ? "default" : "secondary"}>
                {bank.name}
              </AppText>
              <AppText variant="caption" tone="secondary" numberOfLines={1}>
                {bank.accountNumber ? `Account ${bank.accountNumber}` : "No account number"}
              </AppText>
            </View>
            {renderTrailing?.(bank) ?? <ChevronRight size={18} color={colors.textMuted} />}
          </PressableScale>
        </Fragment>
      ))}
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
  muted: {
    opacity: 0.5,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 44 + Spacing.md,
  },
});
