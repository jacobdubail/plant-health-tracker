import { describe, expect, it } from "vitest";
import { logWateringsRequestSchema, wateringHistoryResponseSchema } from "./waterings";

const id = () => crypto.randomUUID();

describe("logWateringsRequestSchema", () => {
  it("accepts Plant ids with the date left to the server", () => {
    const plantIds = [id(), id()];
    expect(logWateringsRequestSchema.parse({ plantIds })).toEqual({ plantIds });
  });

  it("rejects an empty list", () => {
    expect(logWateringsRequestSchema.safeParse({ plantIds: [] }).success).toBe(false);
  });

  it("rejects an id that isn't a uuid", () => {
    expect(logWateringsRequestSchema.safeParse({ plantIds: ["pothos"] }).success).toBe(false);
  });

  it("rejects a date that isn't YYYY-MM-DD", () => {
    expect(logWateringsRequestSchema.safeParse({ plantIds: [id()], wateredOn: "Dec 19" }).success).toBe(false);
  });
});

describe("wateringHistoryResponseSchema", () => {
  it("accepts an empty history", () => {
    expect(wateringHistoryResponseSchema.parse({ waterings: [] })).toEqual({ waterings: [] });
  });

  it("requires createdAt as an ISO timestamp", () => {
    const entry = { id: id(), wateredOn: "2026-12-19", createdAt: "yesterday" };
    expect(wateringHistoryResponseSchema.safeParse({ waterings: [entry] }).success).toBe(false);
  });
});
