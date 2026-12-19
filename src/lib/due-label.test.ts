import { describe, expect, it } from "vitest";
import { dueLabel, formatDay } from "./due-label";

describe("dueLabel", () => {
  it.each([
    ["2026-01-11", "Today"],
    ["2026-01-12", "Tomorrow"],
    ["2026-01-10", "1 day overdue"],
    ["2026-01-08", "3 days overdue"],
    ["2026-01-14", "Wed, Jan 14"],
  ])("%s → %s", (dueOn, label) => {
    expect(dueLabel(dueOn, "2026-01-11")).toBe(label);
  });
});

describe("formatDay", () => {
  it("formats the calendar date without shifting it by timezone", () => {
    expect(formatDay("2026-03-08")).toBe("Sun, Mar 8");
  });
});
