export const MARK_VIEWBOX = { x: 150, y: 262, width: 546, height: 470 } as const;

export const MARK_ASPECT_RATIO = MARK_VIEWBOX.width / MARK_VIEWBOX.height;

export const MarkPaths = {
  handle: "M368 376 V352 A64 64 0 0 1 496 352 V376",
  stem: "M314 366 H416 Q432 366 431 382 L414 706 Q413 722 396 722 H292 Q273 722 274 704 L294 384 Q295 366 314 366 Z",
  arm: "M524 364 H630 Q656 364 642 384 Q600 444 540 476 L428 528 L430 462 Z",
  leg: "M420 604 L522 498 L676 676 Q692 702 664 705 L574 709 Q556 710 544 697 Z",
  swoosh:
    "M274 708 C292 566 452 470 654 422 C520 488 402 566 338 690 Q322 722 296 722 Q270 722 274 708 Z",
  swooshGap: "M274 712 C292 566 452 470 660 420",
} as const;

export const SpeedLines = [
  { x: 210, y: 465, width: 58 },
  { x: 158, y: 508, width: 92 },
  { x: 190, y: 551, width: 58 },
] as const;

export const MarkColors = {
  handle: "#EA580C",
  speedLine: "#F97316",
} as const;

type GradientStop = readonly [offset: number, color: string];

export type MarkGradient = {
  name: "stem" | "arm" | "leg" | "swoosh";
  from: readonly [x: number, y: number];
  to: readonly [x: number, y: number];
  stops: readonly GradientStop[];
};

export const MarkGradients: readonly MarkGradient[] = [
  { name: "stem", from: [0, 0], to: [0, 1], stops: [[0, "#F97316"], [1, "#EA580C"]] },
  { name: "arm", from: [0, 0], to: [1, 1], stops: [[0, "#FB923C"], [1, "#F97316"]] },
  { name: "leg", from: [0, 0], to: [1, 1], stops: [[0, "#C2410C"], [1, "#7C2D12"]] },
  {
    name: "swoosh",
    from: [0, 1],
    to: [1, 0],
    stops: [[0, "#EA580C"], [0.6, "#F97316"], [1, "#FDBA74"]],
  },
];
