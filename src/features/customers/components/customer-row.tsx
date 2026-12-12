import ChevronRight from "lucide-react-native/icons/chevron-right";
import { StyleSheet, View } from "react-native";

import { AppText, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { customerInitials, formatPhone, type CustomerWithStats } from "@/domain/customer";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { withAlpha } from "@/lib/color";
import { formatMoney } from "@/lib/money";

type CustomerRowProps = {
  customer: CustomerWithStats;
  currency: string;
  onPress: (customer: CustomerWithStats) => void;
  hint?: string;
  selected?: boolean;
};

export function customerActivity(customer: CustomerWithStats, currency: string): string {
  if (customer.saleCount === 0) return "No sales yet";
  return `${customer.saleCount} sale${customer.saleCount === 1 ? "" : "s"} · ${formatMoney(customer.spent, currency)}`;
}

export function CustomerAvatar({ name, size = 40 }: { name: string; size?: number }) {
  const colors = useThemeColors();
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: withAlpha(colors.primary, 0.14) }]}>
      <AppText variant="label" tone="primary" style={{ fontSize: size * 0.36 }}>
        {customerInitials(name)}
      </AppText>
    </View>
  );
}

export function CustomerRow({ customer, currency, onPress, hint = "Opens the customer", selected = false }: CustomerRowProps) {
  const colors = useThemeColors();
  const phone = formatPhone(customer.phone);
  const activity = customerActivity(customer, currency);
  const owes = customer.balance > 0 ? formatMoney(customer.balance, currency) : null;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${customer.name}, ${phone}, ${activity}${owes ? `, owes ${owes}` : ""}`}
      accessibilityHint={hint}
      accessibilityState={{ selected }}
      pressedScale={0.98}
      onPress={() => onPress(customer)}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: selected ? colors.primary : colors.border }]}
    >
      <CustomerAvatar name={customer.name} />
      <View style={styles.text}>
        <AppText variant="label" numberOfLines={1}>
          {customer.name}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={1}>
          {phone} · {activity}
        </AppText>
      </View>
      {owes && (
        <View style={styles.owes}>
          <AppText variant="caption" tone="secondary">
            Owes
          </AppText>
          <AppText variant="label" style={{ color: colors.warning }}>
            {owes}
          </AppText>
        </View>
      )}
      <ChevronRight size={18} color={colors.textMuted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
  },
  owes: {
    alignItems: "flex-end",
  },
  text: {
    flex: 1,
    minWidth: 0,
    gap: Spacing.xxs,
  },
});
