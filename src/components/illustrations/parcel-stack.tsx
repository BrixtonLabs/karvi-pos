import { G, Rect } from "react-native-svg";

import { IllustrationColors } from "./palette";

const PARCELS = [
  { x: 300, y: 168, width: 42, height: 30, color: IllustrationColors.peach },
  { x: 306, y: 146, width: 30, height: 22, color: IllustrationColors.peachLight },
] as const;

export function ParcelStack() {
  return (
    <G>
      {PARCELS.map((parcel) => (
        <G key={parcel.y}>
          <Rect {...parcel} rx={2} fill={parcel.color} />
          <Rect
            x={parcel.x + parcel.width / 2 - 2}
            y={parcel.y}
            width={4}
            height={parcel.height}
            fill={IllustrationColors.orangeSoft}
          />
        </G>
      ))}
    </G>
  );
}
