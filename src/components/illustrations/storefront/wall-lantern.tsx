import { G, Line, Rect } from "react-native-svg";

import { IllustrationColors } from "../palette";

export function WallLantern() {
  return (
    <G>
      <Line x1={284} y1={104} x2={284} y2={112} stroke={IllustrationColors.brownDeep} strokeWidth={2} />
      <Rect x={277} y={112} width={14} height={20} rx={2} fill={IllustrationColors.brownDeep} />
      <Rect x={280} y={115} width={8} height={14} rx={1} fill={IllustrationColors.glow} />
    </G>
  );
}
