import { useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { StyleSheet, View } from "react-native";

import { AppText, IconBadge, PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { BUSINESS_TYPE_LABELS } from "@/domain/business-type";
import { businessTypeIcon } from "@/features/business/business-type-options";
import { useActiveBusiness } from "@/hooks/use-active-business";
import { useThemeColors } from "@/hooks/use-theme-colors";

export function BusinessProfileCard() {
  const router = useRouter();
  const colors = useThemeColors();
  const { business } = useActiveBusiness();

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Edit business profile"
      onPress={() => router.push("/business/profile")}
      pressedScale={0.98}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      <IconBadge icon={businessTypeIcon(business?.businessType ?? "other")} size={56} />
      <View style={styles.text}>
        <AppText variant="heading" numberOfLines={1}>
          {business?.name ?? "Your Business"}
        </AppText>
        <AppText variant="caption" tone="secondary" numberOfLines={1}>
          {business ? `${BUSINESS_TYPE_LABELS[business.businessType]} · ${business.currency}` : "Complete your business profile"}
        </AppText>
      </View>
      <ChevronRight size={20} color={colors.primary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
  },
  text: {
    flex: 1,
    gap: Spacing.xxs,
  },
});
