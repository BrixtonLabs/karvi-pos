import { useWindowDimensions } from "react-native";

import { MARK_ASPECT_RATIO } from "@/components/brand";
import { STOREFRONT_ASPECT_RATIO } from "@/components/illustrations";

import { SPLASH_LOGO_WIDTH } from "../constants";

export function useSplashLayout() {
  const { width, height } = useWindowDimensions();

  const markHeight = SPLASH_LOGO_WIDTH / MARK_ASPECT_RATIO;
  const brandCenterY = height * 0.3;
  const hillsHeight = Math.round(height * 0.2);
  const storefrontWidth = Math.min(width * 0.82, 340, height * 0.4);
  const storefrontHeight = storefrontWidth / STOREFRONT_ASPECT_RATIO;

  return {
    width,
    height,
    markWidth: SPLASH_LOGO_WIDTH,
    markHeight,
    brandTop: brandCenterY - markHeight / 2,
    markTravel: height / 2 - brandCenterY,
    hillsHeight,
    storefrontWidth,
    storefrontHeight,
    storefrontBottom: hillsHeight - storefrontHeight * 0.12,
  };
}

export type SplashLayout = ReturnType<typeof useSplashLayout>;
