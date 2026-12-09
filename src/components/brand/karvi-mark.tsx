import { useId } from "react";
import Animated, { useAnimatedProps, type SharedValue } from "react-native-reanimated";
import Svg, { Defs, G, LinearGradient, Mask, Path, Rect, Stop } from "react-native-svg";

import {
  MARK_ASPECT_RATIO,
  MARK_VIEWBOX,
  MarkColors,
  MarkGradients,
  MarkPaths,
  SpeedLines,
} from "./mark-geometry";

const AnimatedRect = Animated.createAnimatedComponent(Rect);

const SPEED_LINE_HEIGHT = 22;
const SPEED_LINE_TRAVEL = 56;

type KarviMarkProps = {
  width: number;
  motion?: SharedValue<number>;
};

export function KarviMark({ width, motion }: KarviMarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const ref = (name: string) => `url(#${name}${uid})`;
  const { x, y, width: vbWidth, height: vbHeight } = MARK_VIEWBOX;

  return (
    <Svg width={width} height={width / MARK_ASPECT_RATIO} viewBox={`${x} ${y} ${vbWidth} ${vbHeight}`}>
      <Defs>
        {MarkGradients.map((gradient) => (
          <LinearGradient
            key={gradient.name}
            id={`${gradient.name}${uid}`}
            x1={gradient.from[0]}
            y1={gradient.from[1]}
            x2={gradient.to[0]}
            y2={gradient.to[1]}
          >
            {gradient.stops.map(([offset, color]) => (
              <Stop key={offset} offset={offset} stopColor={color} />
            ))}
          </LinearGradient>
        ))}
        <Mask id={`gap${uid}`} maskUnits="userSpaceOnUse" x={0} y={0} width={1024} height={1024}>
          <Rect x={0} y={0} width={1024} height={1024} fill="#FFFFFF" />
          <Path
            d={MarkPaths.swooshGap}
            fill="none"
            stroke="#000000"
            strokeWidth={22}
            strokeLinecap="round"
          />
        </Mask>
      </Defs>

      <G mask={ref("gap")}>
        <Path d={MarkPaths.leg} fill={ref("leg")} />
        <Path d={MarkPaths.stem} fill={ref("stem")} />
        <Path d={MarkPaths.arm} fill={ref("arm")} />
      </G>
      <Path d={MarkPaths.swoosh} fill={ref("swoosh")} />
      <Path
        d={MarkPaths.handle}
        fill="none"
        stroke={MarkColors.handle}
        strokeWidth={24}
        strokeLinecap="round"
      />

      {SpeedLines.map((line) => (
        <SpeedLine key={line.y} {...line} motion={motion} />
      ))}
    </Svg>
  );
}

type SpeedLineProps = {
  x: number;
  y: number;
  width: number;
  motion?: SharedValue<number>;
};

function SpeedLine({ x, y, width, motion }: SpeedLineProps) {
  const animatedProps = useAnimatedProps(() => {
    const progress = motion ? motion.get() : 1;
    return {
      x: x - (1 - progress) * SPEED_LINE_TRAVEL,
      opacity: progress,
    };
  });

  return (
    <AnimatedRect
      x={x}
      y={y}
      width={width}
      height={SPEED_LINE_HEIGHT}
      rx={SPEED_LINE_HEIGHT / 2}
      fill={MarkColors.speedLine}
      animatedProps={animatedProps}
    />
  );
}
