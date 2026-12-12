import { MARK_VIEWBOX, MarkColors, MarkGradients, MarkPaths, SpeedLines } from "./mark-geometry";

export function karviMarkSvg(width: number, id = "karvi"): string {
  const height = Math.round((width * MARK_VIEWBOX.height) / MARK_VIEWBOX.width);
  const gradients = MarkGradients.map(
    (gradient) =>
      `<linearGradient id="${id}-${gradient.name}" x1="${gradient.from[0]}" y1="${gradient.from[1]}" x2="${gradient.to[0]}" y2="${gradient.to[1]}">${gradient.stops
        .map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`)
        .join("")}</linearGradient>`,
  ).join("");
  const lines = SpeedLines.map((line) => `<rect x="${line.x}" y="${line.y}" width="${line.width}" height="22" rx="11" fill="${MarkColors.speedLine}"/>`).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${MARK_VIEWBOX.x} ${MARK_VIEWBOX.y} ${MARK_VIEWBOX.width} ${MARK_VIEWBOX.height}" width="${width}" height="${height}" role="img" aria-label="Karvi"><defs>${gradients}<mask id="${id}-gap" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect x="0" y="0" width="1024" height="1024" fill="#fff"/><path d="${MarkPaths.swooshGap}" fill="none" stroke="#000" stroke-width="22" stroke-linecap="round"/></mask></defs><g mask="url(#${id}-gap)"><path d="${MarkPaths.leg}" fill="url(#${id}-leg)"/><path d="${MarkPaths.stem}" fill="url(#${id}-stem)"/><path d="${MarkPaths.arm}" fill="url(#${id}-arm)"/></g><path d="${MarkPaths.swoosh}" fill="url(#${id}-swoosh)"/><path d="${MarkPaths.handle}" fill="none" stroke="${MarkColors.handle}" stroke-width="24" stroke-linecap="round"/>${lines}</svg>`;
}
