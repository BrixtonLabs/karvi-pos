import Svg, { Path } from "react-native-svg";

import { IllustrationColors } from "./palette";

type CloudProps = {
  width: number;
  color?: string;
  opacity?: number;
};

export function Cloud({ width, color = IllustrationColors.peachLight, opacity = 0.7 }: CloudProps) {
  return (
    <Svg width={width} height={width * 0.45} viewBox="0 0 120 54">
      <Path
        d="M14 54 C2 54 0 38 12 36 C12 22 30 18 38 26 C42 8 70 4 78 22 C90 14 108 22 104 38 C118 38 120 54 106 54 Z"
        fill={color}
        opacity={opacity}
      />
    </Svg>
  );
}
