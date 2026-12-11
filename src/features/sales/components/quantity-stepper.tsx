import Minus from "lucide-react-native/icons/minus";
import Plus from "lucide-react-native/icons/plus";
import Trash2 from "lucide-react-native/icons/trash-2";
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import { PressableScale } from "@/components/ui";
import { Radius, Spacing } from "@/constants/spacing";
import { FontFamily } from "@/constants/typography";
import { useThemeColors } from "@/hooks/use-theme-colors";
import { parseQuantity, toQuantityInput } from "@/lib/quantity";
import { CART_STEP } from "@/stores/cart-store";

type QuantityStepperProps = {
  productName: string;
  value: number;
  max?: number;
  onChange: (quantity: number) => void;
  onRemove: () => void;
};

export function QuantityStepper({ productName, value, max, onChange, onRemove }: QuantityStepperProps) {
  const colors = useThemeColors();
  const [draft, setDraft] = useState<string | null>(null);
  const removes = value <= CART_STEP;
  const atMax = max !== undefined && value >= max;
  const limit = (quantity: number) => (max === undefined ? quantity : Math.min(quantity, max));

  const changeText = (text: string) => {
    setDraft(text);
    const quantity = parseQuantity(text);
    if (quantity !== null && quantity > 0 && limit(quantity) > 0) onChange(limit(quantity));
  };

  return (
    <View style={[styles.stepper, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={removes ? `Remove ${productName} from the sale` : `Decrease quantity of ${productName}`}
        hitSlop={6}
        pressedScale={0.9}
        onPress={() => (removes ? onRemove() : onChange(value - CART_STEP))}
        style={styles.button}
      >
        {removes ? <Trash2 size={16} color={colors.danger} /> : <Minus size={16} color={colors.text} />}
      </PressableScale>
      <TextInput
        accessibilityLabel={`Quantity of ${productName}`}
        value={draft ?? toQuantityInput(value)}
        onChangeText={changeText}
        onBlur={() => setDraft(null)}
        keyboardType="decimal-pad"
        inputMode="decimal"
        selectTextOnFocus
        maxLength={13}
        selectionColor={colors.primary}
        style={[styles.input, { color: colors.text }]}
      />
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`Increase quantity of ${productName}`}
        hitSlop={6}
        pressedScale={0.9}
        accessibilityState={{ disabled: atMax }}
        disabled={atMax}
        onPress={() => onChange(limit(value + CART_STEP))}
        style={styles.button}
      >
        <Plus size={16} color={atMax ? colors.textMuted : colors.primary} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.xs,
  },
  button: {
    width: 34,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    minWidth: 44,
    maxWidth: 76,
    paddingVertical: 0,
    paddingHorizontal: Spacing.xxs,
    textAlign: "center",
    fontFamily: FontFamily.semibold,
    fontSize: 15,
  },
});
