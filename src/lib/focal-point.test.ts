import { describe, expect, it } from "vitest";
import { objectPosition, toFocalPoint } from "./focal-point";

describe("toFocalPoint", () => {
  it("keeps a point inside the photo", () => {
    expect(toFocalPoint({ x: 0.25, y: 0.6 })).toEqual({ x: 0.25, y: 0.6 });
  });

  it("clamps values outside 0–1", () => {
    expect(toFocalPoint({ x: -0.2, y: 1.4 })).toEqual({ x: 0, y: 1 });
  });

  it.each([null, undefined, "center", {}, { x: 0.5 }, { x: "0.5", y: 0.5 }, { x: Number.NaN, y: 0.5 }, { x: 0.5, y: Infinity }])(
    "treats %j as no point",
    (value) => {
      expect(toFocalPoint(value)).toBeNull();
    },
  );
});

describe("objectPosition", () => {
  it("is a percentage pair", () => {
    expect(objectPosition({ x: 0.333, y: 0.7 })).toBe("33.3% 70%");
  });

  it("is undefined without a point, so the photo stays centered", () => {
    expect(objectPosition(null)).toBeUndefined();
  });
});
