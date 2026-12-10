import ImagePlus from "lucide-react-native/icons/image-plus";
import Trash2 from "lucide-react-native/icons/trash-2";
import { StyleSheet, View } from "react-native";

import { AppText, Button } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";

import { ProductThumbnail } from "./product-thumbnail";

type ProductImageFieldProps = {
  uri: string | null;
  onRemove: () => void;
  onPick?: () => void;
};

export function ProductImageField({ uri, onRemove, onPick }: ProductImageFieldProps) {
  return (
    <View style={styles.row}>
      <ProductThumbnail uri={uri} size={88} radius={Radius.lg} />
      <View style={styles.side}>
        <AppText variant="label">Photo</AppText>
        <AppText variant="caption" tone="secondary">
          {uri ? "Shown on the product list and details." : "Optional. Products without a photo show a placeholder."}
        </AppText>
        <View style={styles.actions}>
          {onPick && <Button label={uri ? "Change" : "Add photo"} icon={ImagePlus} variant="soft" size="sm" onPress={onPick} />}
          {uri && <Button label="Remove" icon={Trash2} variant="soft" size="sm" onPress={onRemove} />}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.lg,
  },
  side: {
    flex: 1,
    gap: Spacing.xs,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
