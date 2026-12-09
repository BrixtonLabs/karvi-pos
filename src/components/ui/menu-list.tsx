import { useRouter } from "expo-router";
import { Fragment } from "react";
import { StyleSheet, View } from "react-native";

import { Spacing } from "@/constants/spacing";
import { useThemeColors } from "@/hooks/use-theme-colors";

import { Card } from "./card";
import { MenuItem, type MenuItemData } from "./menu-item";

type MenuListProps = {
  items: readonly MenuItemData[];
};

export function MenuList({ items }: MenuListProps) {
  const colors = useThemeColors();
  const router = useRouter();

  return (
    <Card style={styles.card}>
      {items.map((item, index) => (
        <Fragment key={item.title}>
          {index > 0 && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
          <MenuItem {...item} onPress={item.href ? () => router.navigate(item.href!) : undefined} />
        </Fragment>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: Spacing.xs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 52,
  },
});
