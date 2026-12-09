import Svg, { Rect } from "react-native-svg";

import { IllustrationColors } from "../palette";
import { ParcelStack } from "../parcel-stack";
import { PottedPlant } from "../potted-plant";
import { Awning } from "./awning";
import { ShopDoor } from "./shop-door";
import { ShopWindow } from "./shop-window";
import { WallLantern } from "./wall-lantern";

export const STOREFRONT_ASPECT_RATIO = 360 / 210;

type StorefrontProps = {
  width: number;
};

export function Storefront({ width }: StorefrontProps) {
  return (
    <Svg width={width} height={width / STOREFRONT_ASPECT_RATIO} viewBox="0 0 360 210">
      <Rect x={72} y={74} width={216} height={124} fill={IllustrationColors.wall} />
      <Awning />
      <ShopWindow />
      <ShopDoor />
      <WallLantern />
      <PottedPlant />
      <ParcelStack />
      <Rect x={56} y={194} width={248} height={10} rx={3} fill={IllustrationColors.orange} />
    </Svg>
  );
}
