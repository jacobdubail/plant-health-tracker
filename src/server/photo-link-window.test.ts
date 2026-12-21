import { describe, expect, it } from "vitest";
import { LINK_WINDOW_MS, linkValidUntil, minLinkLifetimeMs } from "./photo-link-window";

const at = (iso: string) => Date.parse(iso);

describe("linkValidUntil", () => {
  it("is the end of the next hour", () => {
    expect(linkValidUntil(at("2026-12-21T10:00:00Z"))).toBe(at("2026-12-21T12:00:00Z"));
    expect(linkValidUntil(at("2026-12-21T10:59:59.999Z"))).toBe(at("2026-12-21T12:00:00Z"));
  });

  it("is the same for every moment in one hour, so links stay the same across renders", () => {
    const start = at("2026-12-21T10:00:00Z");
    const samples = [0, 1, 15 * 60_000, LINK_WINDOW_MS - 1].map((offset) => linkValidUntil(start + offset));
    expect(new Set(samples).size).toBe(1);
  });

  it("moves on at the top of the hour", () => {
    expect(linkValidUntil(at("2026-12-21T11:00:00Z"))).toBe(at("2026-12-21T13:00:00Z"));
  });
});

describe("minLinkLifetimeMs", () => {
  it("is always more than one hour", () => {
    for (const iso of ["2026-12-21T10:00:00Z", "2026-12-21T10:30:00Z", "2026-12-21T10:59:59.999Z"]) {
      expect(minLinkLifetimeMs(at(iso))).toBeGreaterThan(LINK_WINDOW_MS);
      expect(minLinkLifetimeMs(at(iso))).toBeLessThanOrEqual(2 * LINK_WINDOW_MS);
    }
  });
});
