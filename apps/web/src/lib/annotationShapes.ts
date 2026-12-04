import type { PreviewAnnotationPoint, PreviewAnnotationRect } from "@t3tools/contracts";

export type AnnotationShape = "rect" | "ellipse";

interface Size {
  readonly width: number;
  readonly height: number;
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

/**
 * The box dragged from `from` to `to`, kept inside the image. `square` locks both sides to the
 * shorter drag so Shift gives a square or a circle. `null` until the drag is `minSize` long.
 */
export function shapeBox(
  from: PreviewAnnotationPoint,
  to: PreviewAnnotationPoint,
  image: Size,
  minSize: number,
  square = false,
): PreviewAnnotationRect | null {
  let dx = clamp(to.x, image.width) - from.x;
  let dy = clamp(to.y, image.height) - from.y;
  if (square) {
    const side = Math.min(Math.abs(dx), Math.abs(dy));
    dx = Math.sign(dx) * side;
    dy = Math.sign(dy) * side;
  }
  if (Math.max(Math.abs(dx), Math.abs(dy)) < minSize) return null;
  return {
    x: Math.min(from.x, from.x + dx),
    y: Math.min(from.y, from.y + dy),
    width: Math.abs(dx),
    height: Math.abs(dy),
  };
}

/** SVG path data, so canvas `Path2D` flattens shapes exactly like strokes. */
export function shapePath(shape: AnnotationShape, box: PreviewAnnotationRect): string {
  const { x, y, width, height } = box;
  if (shape === "rect") return `M ${x} ${y} H ${x + width} V ${y + height} H ${x} Z`;
  const rx = width / 2;
  const ry = height / 2;
  const cy = y + ry;
  return `M ${x} ${cy} A ${rx} ${ry} 0 1 0 ${x + width} ${cy} A ${rx} ${ry} 0 1 0 ${x} ${cy} Z`;
}

// A hand-drawn underline drifts a few percent off its chord; an intended curve bends further.
const MAX_DEVIATION = 0.08;
// Pointer jitter can step back a little; a scribble doubles back along the line.
const MAX_BACKTRACK = 0.05;
// Within this many degrees of horizontal or vertical, a straightened line levels out.
const AXIS_SNAP_DEGREES = 10;

/**
 * The straight segment a wobbly freehand stroke was meant to be, or `null` when the stroke is
 * shorter than `minLength` or not close enough to a line. Only the shape of the stroke counts,
 * not how densely the pointer sampled it.
 */
export function straightenStroke(
  points: ReadonlyArray<PreviewAnnotationPoint>,
  minLength: number,
): { readonly from: PreviewAnnotationPoint; readonly to: PreviewAnnotationPoint } | null {
  const from = points[0];
  const to = points.at(-1);
  if (!from || !to || points.length < 2) return null;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const chord = Math.hypot(dx, dy);
  if (chord < minLength) return null;

  let furthest = 0;
  let sumX = 0;
  let sumY = 0;
  for (const point of points) {
    const along = (dx * (point.x - from.x) + dy * (point.y - from.y)) / chord;
    const across = Math.abs(dx * (point.y - from.y) - dy * (point.x - from.x)) / chord;
    if (across > chord * MAX_DEVIATION || along < furthest - chord * MAX_BACKTRACK) return null;
    furthest = Math.max(furthest, along);
    sumX += point.x;
    sumY += point.y;
  }

  const degrees = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI);
  if (Math.min(degrees, 180 - degrees) <= AXIS_SNAP_DEGREES) {
    const y = sumY / points.length;
    return { from: { x: from.x, y }, to: { x: to.x, y } };
  }
  if (Math.abs(degrees - 90) <= AXIS_SNAP_DEGREES) {
    const x = sumX / points.length;
    return { from: { x, y: from.y }, to: { x, y: to.y } };
  }
  return { from, to };
}
