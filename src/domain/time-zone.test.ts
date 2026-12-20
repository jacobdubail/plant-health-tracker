import { describe, expect, it } from "vitest";
import { canonicalTimeZone, timeZoneOptions } from "./time-zone";

describe("canonicalTimeZone", () => {
  it("keeps a canonical name", () => {
    expect(canonicalTimeZone("America/Los_Angeles")).toBe("America/Los_Angeles");
  });

  it("canonicalizes aliases and case", () => {
    expect(canonicalTimeZone("US/Pacific")).toBe("America/Los_Angeles");
    expect(canonicalTimeZone("america/new_york")).toBe("America/New_York");
  });

  it("accepts UTC, which supportedValuesOf omits", () => {
    expect(canonicalTimeZone("UTC")).toBe("UTC");
  });

  it("rejects unknown names, blanks and raw offsets", () => {
    for (const value of ["Mars/Olympus_Mons", "", " America/Los_Angeles", "+05:00", "-08:00"]) {
      expect(canonicalTimeZone(value), value).toBeNull();
    }
  });
});

describe("timeZoneOptions", () => {
  it("always offers UTC", () => {
    expect(timeZoneOptions("America/Los_Angeles")).toContain("UTC");
  });

  it("includes a current zone the runtime doesn't list", () => {
    expect(timeZoneOptions("UTC")).toContain("UTC");
    expect(timeZoneOptions("America/Los_Angeles")).toContain("America/Los_Angeles");
  });
});
