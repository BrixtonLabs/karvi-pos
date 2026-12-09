import { Circle, G, Line, Rect, Text } from "react-native-svg";

import { IllustrationColors } from "../palette";

const SHRUBS = [
  { cx: 102, cy: 163, r: 7 },
  { cx: 116, cy: 160, r: 9 },
  { cx: 160, cy: 162, r: 8 },
  { cx: 174, cy: 164, r: 6 },
] as const;

export function ShopWindow() {
  return (
    <G>
      <Rect x={86} y={104} width={104} height={64} rx={4} fill={IllustrationColors.brown} />
      <Rect x={92} y={110} width={92} height={52} rx={2} fill={IllustrationColors.peach} opacity={0.6} />
      {SHRUBS.map((shrub) => (
        <Circle key={shrub.cx} {...shrub} fill={IllustrationColors.leaf} />
      ))}
      <Rect x={84} y={166} width={108} height={8} rx={2} fill={IllustrationColors.orange} />
      <OpenSign />
    </G>
  );
}

function OpenSign() {
  return (
    <G>
      <Line x1={138} y1={106} x2={124} y2={118} stroke={IllustrationColors.brownDeep} strokeWidth={1.5} />
      <Line x1={138} y1={106} x2={152} y2={118} stroke={IllustrationColors.brownDeep} strokeWidth={1.5} />
      <Rect
        x={115}
        y={117}
        width={46}
        height={18}
        rx={3}
        fill={IllustrationColors.white}
        stroke={IllustrationColors.orange}
        strokeWidth={1.5}
      />
      <Text x={138} y={130} fontSize={10} fontWeight="700" textAnchor="middle" fill={IllustrationColors.rust}>
        OPEN
      </Text>
    </G>
  );
}
