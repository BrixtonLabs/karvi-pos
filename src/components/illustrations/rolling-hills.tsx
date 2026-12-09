import { useId } from "react";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

import { IllustrationColors } from "./palette";

type RollingHillsProps = {
  width: number;
  height: number;
};

export function RollingHills({ width, height }: RollingHillsProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");

  return (
    <Svg width={width} height={height} viewBox="0 0 400 160" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`hill${uid}`} x1={0} y1={0} x2={0} y2={1}>
          <Stop offset={0} stopColor={IllustrationColors.orangeSoft} />
          <Stop offset={0.45} stopColor={IllustrationColors.orangeBright} />
          <Stop offset={1} stopColor={IllustrationColors.orange} />
        </LinearGradient>
      </Defs>
      <Path d="M0 20 C110 -4 290 -4 400 16 V160 H0 Z" fill={IllustrationColors.peach} opacity={0.7} />
      <Path d="M0 46 C130 14 270 14 400 40 V160 H0 Z" fill={`url(#hill${uid})`} />
    </Svg>
  );
}
