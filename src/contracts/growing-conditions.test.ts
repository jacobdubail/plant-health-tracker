import { describe, expect, it } from "vitest";
import { growingConditionsLine } from "./growing-conditions";

describe("growingConditionsLine", () => {
  it("joins recorded conditions in a fixed order with short pot sizes", () => {
    expect(growingConditionsLine({ potSize: "medium", light: "bright-indirect", potMaterial: "terracotta" })).toBe(
      "Bright, indirect light · Terracotta · Medium pot",
    );
  });

  it("leaves out an 'Other' pot material", () => {
    expect(growingConditionsLine({ potMaterial: "other", drainage: "no-hole" })).toBe("No drainage hole");
  });

  it("is null when nothing was recorded", () => {
    expect(growingConditionsLine(null)).toBeNull();
    expect(growingConditionsLine({})).toBeNull();
  });
});
