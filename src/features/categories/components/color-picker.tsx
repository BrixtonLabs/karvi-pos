import Check from "lucide-react-native/icons/check";
import { StyleSheet, View } from "react-native";

import { PressableScale } from "@/components/ui";
import { CATEGORY_COLOR_OPTIONS, CATEGORY_COLORS } from "@/domain/category";
import { Radius, Spacing } from "@/constants/spacing";

const COLOR_NAMES = Object.fromEntries(Object.entries(CATEGORY_COLORS).map(([name, hex]) => [hex, name]));

type ColorPickerProps = {
  value: string;
  onChange: (color: string) => void;
};

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Color">
      {CATEGORY_COLOR_OPTIONS.map((color) => {
        const selected = color.toLowerCase() === value.toLowerCase();
        return (
          <PressableScale
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={COLOR_NAMES[color] ?? color}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(color)}
            pressedScale={0.88}
            style={[styles.ring, { borderColor: selected ? color : "transparent" }]}
          >
            <View style={[styles.swatch, { backgroundColor: color }]}>
              {selected && <Check size={16} color="#FFFFFF" strokeWidth={3} />}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  ring: {
    padding: 3,
    borderRadius: Radius.pill,
    borderWidth: 2,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
});
