import type { LucideIcon } from "lucide-react-native";
import Banknote from "lucide-react-native/icons/banknote";
import Landmark from "lucide-react-native/icons/landmark";
import Smartphone from "lucide-react-native/icons/smartphone";

import type { PaymentMethod } from "@/domain/payment";
import type { Tone } from "@/hooks/use-tone-color";

export const PAYMENT_METHOD_ICONS: Record<PaymentMethod, LucideIcon> = {
  cash: Banknote,
  online: Smartphone,
  bank_transfer: Landmark,
};

export const PAYMENT_METHOD_TONES: Record<PaymentMethod, Tone> = {
  cash: "success",
  online: "info",
  bank_transfer: "primary",
};
