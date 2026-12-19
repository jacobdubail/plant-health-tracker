import { describe, expect, it } from "vitest";
import { addDays, daysBetween, localDateIn, weekdayOf } from "./local-date";

describe("LocalDate helpers", () => {
  it("adds days across month and year ends", () => {
    expect(addDays("2025-12-30", 3)).toBe("2026-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("is unaffected by DST changes", () => {
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(daysBetween("2026-11-01", "2026-11-02")).toBe(1);
  });

  it("reports weekdays with Sunday as 0", () => {
    expect(weekdayOf("2026-01-04")).toBe(0);
    expect(weekdayOf("2026-01-07")).toBe(3);
  });

  it("reads the calendar date in a timezone", () => {
    expect(localDateIn(new Date("2026-01-11T07:59:00Z"), "America/Los_Angeles")).toBe("2026-01-10");
  });

  it("rejects malformed dates", () => {
    expect(() => addDays("2026-1-4", 1)).toThrow(RangeError);
  });
});
