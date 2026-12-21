import { describe, expect, it } from "vitest";
import { romanNumeral } from "./roman-numeral";

describe("romanNumeral", () => {
  it.each([[1, "i"], [4, "iv"], [6, "vi"], [9, "ix"], [14, "xiv"]])("%i → %s", (n, numeral) => {
    expect(romanNumeral(n)).toBe(numeral);
  });
});
