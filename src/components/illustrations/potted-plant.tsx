import { Ellipse, G, Path, Rect } from "react-native-svg";

import { IllustrationColors } from "./palette";

const LEAVES = [
  { cx: 28, cy: 150, angle: -38, color: IllustrationColors.leafDark },
  { cx: 50, cy: 150, angle: 38, color: IllustrationColors.leafDark },
  { cx: 32, cy: 140, angle: -14, color: IllustrationColors.leaf },
  { cx: 46, cy: 140, angle: 16, color: IllustrationColors.leafLight },
  { cx: 39, cy: 136, angle: 0, color: IllustrationColors.leaf },
] as const;

export function PottedPlant() {
  return (
    <G>
      {LEAVES.map((leaf) => (
        <Ellipse
          key={`${leaf.cx}-${leaf.cy}`}
          cx={leaf.cx}
          cy={leaf.cy}
          rx={7}
          ry={17}
          fill={leaf.color}
          transform={`rotate(${leaf.angle} ${leaf.cx} ${leaf.cy + 12})`}
        />
      ))}
      <Path d="M22 172 H56 L52 198 H26 Z" fill={IllustrationColors.orange} />
      <Rect x={20} y={166} width={38} height={8} rx={2} fill={IllustrationColors.rust} />
    </G>
  );
}
