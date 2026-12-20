import { describe, expect, it } from "vitest";
import { comparePair } from "./compare-pair";

const a = { id: "a", takenAt: new Date("2026-10-01T18:00:00Z") };
const b = { id: "b", takenAt: new Date("2026-11-01T18:00:00Z") };
const c = { id: "c", takenAt: new Date("2026-12-01T18:00:00Z") };
const timeline = [a, b, c];

describe("comparePair", () => {
  it("defaults to the first and latest Check-ins", () => {
    expect(comparePair(timeline, {})).toEqual({ before: a, after: c });
  });

  it("uses the two the owner picked", () => {
    expect(comparePair(timeline, { before: "a", after: "b" })).toEqual({ before: a, after: b });
  });

  it("puts the older one first whichever way round they were picked", () => {
    expect(comparePair(timeline, { before: "c", after: "b" })).toEqual({ before: b, after: c });
  });

  it("fills in an unknown or missing pick with the default, never the same Check-in twice", () => {
    expect(comparePair(timeline, { before: "nope", after: "b" })).toEqual({ before: a, after: b });
    expect(comparePair(timeline, { before: "b" })).toEqual({ before: b, after: c });
    expect(comparePair(timeline, { before: "c" })).toEqual({ before: a, after: c });
    expect(comparePair(timeline, { before: "a", after: "a" })).toEqual({ before: a, after: c });
  });

  it("needs at least two Check-ins", () => {
    expect(comparePair([a], {})).toBeNull();
    expect(comparePair([], {})).toBeNull();
  });
});
