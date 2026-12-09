import Svg, { G, Rect } from "react-native-svg";

import { IllustrationColors } from "./palette";

type Building = { x: number; width: number; height: number };

const BUILDINGS: readonly Building[] = [
  { x: 0, width: 34, height: 70 },
  { x: 30, width: 44, height: 104 },
  { x: 70, width: 30, height: 60 },
  { x: 290, width: 36, height: 84 },
  { x: 322, width: 40, height: 122 },
  { x: 358, width: 42, height: 76 },
];

const BASE = 140;

type CitySkylineProps = {
  width: number;
  color?: string;
  windowColor?: string;
};

export function CitySkyline({
  width,
  color = IllustrationColors.peachLight,
  windowColor = IllustrationColors.cream,
}: CitySkylineProps) {
  return (
    <Svg width={width} height={width * 0.35} viewBox={`0 0 400 ${BASE}`}>
      {BUILDINGS.map((building) => (
        <BuildingShape key={building.x} {...building} color={color} windowColor={windowColor} />
      ))}
    </Svg>
  );
}

type BuildingShapeProps = Building & { color: string; windowColor: string };

function BuildingShape({ x, width, height, color, windowColor }: BuildingShapeProps) {
  const top = BASE - height;
  const columns = Math.max(1, Math.floor((width - 8) / 12));
  const rows = Math.floor((height - 16) / 18);

  return (
    <G>
      <Rect x={x} y={top} width={width} height={height} rx={3} fill={color} opacity={0.6} />
      {Array.from({ length: rows }, (_, row) =>
        Array.from({ length: columns }, (_, column) => (
          <Rect
            key={`${row}-${column}`}
            x={x + 6 + column * 12}
            y={top + 10 + row * 18}
            width={6}
            height={9}
            rx={1}
            fill={windowColor}
            opacity={0.8}
          />
        )),
      )}
    </G>
  );
}
