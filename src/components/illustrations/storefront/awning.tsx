import { G, Path, Rect } from "react-native-svg";

import { IllustrationColors } from "../palette";

const LEFT = 60;
const RIGHT = 300;
const TOP = 58;
const DEPTH = 16;
const SEGMENTS = 7;

export function Awning() {
  const segmentWidth = (RIGHT - LEFT) / SEGMENTS;
  const radius = segmentWidth / 2;

  return (
    <G>
      {Array.from({ length: SEGMENTS }, (_, index) => {
        const x = LEFT + index * segmentWidth;
        const striped = index % 2 === 0;
        return (
          <Path
            key={index}
            d={`M${x} ${TOP} h${segmentWidth} v${DEPTH} a${radius} ${radius} 0 0 1 ${-segmentWidth} 0 Z`}
            fill={striped ? IllustrationColors.orangeBright : IllustrationColors.white}
            stroke={IllustrationColors.orangeSoft}
            strokeWidth={1.5}
          />
        );
      })}
      <Rect x={LEFT - 4} y={TOP - 14} width={RIGHT - LEFT + 8} height={16} rx={8} fill={IllustrationColors.orange} />
    </G>
  );
}
