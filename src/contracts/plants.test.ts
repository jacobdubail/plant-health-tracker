import { describe, expect, it } from "vitest";
import { listPlantsResponseSchema } from "./plants";

describe("listPlantsResponseSchema", () => {
  it("accepts an empty Plant list", () => {
    expect(listPlantsResponseSchema.parse({ plants: [] })).toEqual({ plants: [] });
  });

  it("rejects a Plant missing its nickname", () => {
    const bad = { plants: [{ id: crypto.randomUUID(), archived: false, createdAt: new Date().toISOString() }] };
    expect(listPlantsResponseSchema.safeParse(bad).success).toBe(false);
  });
});
