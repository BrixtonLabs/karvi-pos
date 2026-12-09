import Svg, { Path } from "react-native-svg";

import { IllustrationColors } from "./palette";

type CornerBlobProps = {
  width: number;
  color?: string;
};

export function CornerBlob({ width, color = IllustrationColors.peachLight }: CornerBlobProps) {
  return (
    <Svg width={width} height={width * 0.9} viewBox="0 0 300 270">
      <Path
        d="M0 0 H300 C270 60 220 92 160 112 C96 134 58 176 30 230 C20 250 10 262 0 270 Z"
        fill={color}
        opacity={0.45}
      />
      <Path
        d="M0 0 H220 C196 46 156 70 110 86 C60 104 30 140 0 186 Z"
        fill={color}
        opacity={0.55}
      />
    </Svg>
  );
}
