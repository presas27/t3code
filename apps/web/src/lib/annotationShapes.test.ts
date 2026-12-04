import { describe, expect, it } from "vite-plus/test";

import { shapeBox, shapePath, straightenStroke } from "./annotationShapes";

const image = { width: 200, height: 100 };

describe("shapeBox", () => {
  it("normalizes a drag in any direction and clamps it to the image", () => {
    expect(shapeBox({ x: 150, y: 80 }, { x: 260, y: -20 }, image, 4)).toEqual({
      x: 150,
      y: 0,
      width: 50,
      height: 80,
    });
  });

  it("locks to a square on the shorter side", () => {
    expect(shapeBox({ x: 50, y: 50 }, { x: 10, y: 80 }, image, 4, true)).toEqual({
      x: 20,
      y: 50,
      width: 30,
      height: 30,
    });
  });

  it("ignores a click without a drag", () => {
    expect(shapeBox({ x: 50, y: 50 }, { x: 52, y: 51 }, image, 4)).toBeNull();
  });
});

describe("shapePath", () => {
  it("closes rectangles and ellipses so Path2D strokes every side", () => {
    const box = { x: 10, y: 20, width: 40, height: 30 };
    expect(shapePath("rect", box)).toBe("M 10 20 H 50 V 50 H 10 Z");
    expect(shapePath("ellipse", box)).toBe("M 10 35 A 20 15 0 1 0 50 35 A 20 15 0 1 0 10 35 Z");
  });
});

describe("straightenStroke", () => {
  it("levels a shaky underline at its average height", () => {
    const line = straightenStroke(
      [
        { x: 10, y: 50 },
        { x: 60, y: 53 },
        { x: 110, y: 48 },
        { x: 160, y: 55 },
      ],
      24,
    );
    expect(line).toEqual({ from: { x: 10, y: 51.5 }, to: { x: 160, y: 51.5 } });
  });

  it("stands a near-vertical stroke upright", () => {
    expect(
      straightenStroke(
        [
          { x: 40, y: 10 },
          { x: 44, y: 60 },
          { x: 42, y: 110 },
        ],
        24,
      ),
    ).toEqual({ from: { x: 42, y: 10 }, to: { x: 42, y: 110 } });
  });

  it("keeps a deliberate diagonal at its angle", () => {
    expect(
      straightenStroke(
        [
          { x: 0, y: 0 },
          { x: 52, y: 48 },
          { x: 100, y: 100 },
        ],
        24,
      ),
    ).toEqual({
      from: { x: 0, y: 0 },
      to: { x: 100, y: 100 },
    });
  });

  it("straightens a slow, densely sampled stroke with pointer jitter", () => {
    const jitter = (index: number) => [0, 1, 0, -1][index % 4]!;
    const level = Array.from({ length: 300 }, (_, index) => ({
      x: 20 + index,
      y: 80 + jitter(index) + index * 0.02,
    }));
    expect(straightenStroke(level, 24)).not.toBeNull();
    const diagonal = Array.from({ length: 200 }, (_, index) => ({
      x: 20 + index + jitter(index),
      y: 20 + index * 0.6 + jitter(index + 1),
    }));
    expect(straightenStroke(diagonal, 24)).not.toBeNull();
  });

  it("leaves curves, scribbles, and short marks freehand", () => {
    const arc = Array.from({ length: 20 }, (_, index) => {
      const angle = (Math.PI * index) / 19;
      return { x: 100 - 80 * Math.cos(angle), y: 80 - 40 * Math.sin(angle) };
    });
    expect(straightenStroke(arc, 24)).toBeNull();
    const backAndForth = [0, 120, 30, 150, 60, 180].map((x) => ({ x, y: 50 }));
    expect(straightenStroke(backAndForth, 24)).toBeNull();
    expect(
      straightenStroke(
        [
          { x: 0, y: 0 },
          { x: 10, y: 1 },
        ],
        24,
      ),
    ).toBeNull();
  });
});
