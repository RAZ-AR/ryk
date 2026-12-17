import { describe, expect, it } from "vitest";
import { PRINT_SHAPES, pickShape, shapePath } from "./print";

describe("фигуры карточек", () => {
  it("одна карточка — одна фигура навсегда", () => {
    expect(pickShape("Джазовый вечер")).toBe(pickShape("Джазовый вечер"));
  });

  it("за много карточек встречается каждая фигура", () => {
    const shapes = new Set(Array.from({ length: 200 }, (_, i) => pickShape(`s${i}`)));
    expect(shapes.size).toBe(PRINT_SHAPES.length);
  });

  it("контур замкнут и не выходит за радиус", () => {
    for (const shape of PRINT_SHAPES) {
      const d = shapePath(shape, 90);
      expect(d.endsWith("Z")).toBe(true);
      const nums = d.match(/-?\d+\.\d/g)!.map(Number);
      expect(Math.max(...nums.map(Math.abs))).toBeLessThanOrEqual(90.1);
    }
  });
});
