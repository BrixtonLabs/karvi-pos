import { Circle, G, Line, Rect } from "react-native-svg";

import { IllustrationColors } from "../palette";

export function ShopDoor() {
  return (
    <G>
      <Rect x={206} y={100} width={62} height={96} rx={3} fill={IllustrationColors.brownDeep} />
      <Rect x={212} y={106} width={50} height={90} fill={IllustrationColors.brown} />
      <Rect x={217} y={111} width={40} height={46} rx={2} fill={IllustrationColors.peach} opacity={0.75} />
      <Line
        x1={226}
        y1={146}
        x2={246}
        y2={120}
        stroke={IllustrationColors.white}
        strokeWidth={3}
        strokeLinecap="round"
        opacity={0.6}
      />
      <Circle cx={255} cy={164} r={3} fill={IllustrationColors.peach} />
    </G>
  );
}
