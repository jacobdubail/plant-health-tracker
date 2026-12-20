import { describe, expect, it } from "vitest";
import { createPlantRequestSchema, listPlantsResponseSchema, logWateringRequestSchema } from "./plants";
import { defaultCommonName } from "./species";

const species = {
  scientificName: "Epipremnum aureum",
  authorship: "(Linden & André) G.S.Bunting",
  commonNames: ["Golden pothos"],
  confidence: 0.9,
  gbifId: "1",
  powoId: null,
};

describe("listPlantsResponseSchema", () => {
  it("accepts an empty Plant list", () => {
    expect(listPlantsResponseSchema.parse({ plants: [] })).toEqual({ plants: [] });
  });

  it("rejects a Plant missing its nickname", () => {
    const bad = {
      plants: [
        {
          id: crypto.randomUUID(),
          archived: false,
          createdAt: new Date().toISOString(),
          species: { scientificName: "x", commonName: "x" },
          photoUrl: null,
        },
      ],
    };
    expect(listPlantsResponseSchema.safeParse(bad).success).toBe(false);
  });
});

describe("createPlantRequestSchema", () => {
  it("allows the nickname to be omitted", () => {
    const request = { species, photoPathname: "photos/u/a.jpg", lastWatered: "today" };
    expect(createPlantRequestSchema.safeParse(request).success).toBe(true);
  });

  it("trims the nickname", () => {
    const parsed = createPlantRequestSchema.parse({ species, photoPathname: "p", nickname: "  Kitchen Pothos ", lastWatered: "today" });
    expect(parsed.nickname).toBe("Kitchen Pothos");
  });

  it("rejects a confidence above 1", () => {
    const bad = { species: { ...species, confidence: 1.2 }, photoPathname: "p", lastWatered: "today" };
    expect(createPlantRequestSchema.safeParse(bad).success).toBe(false);
  });
});

describe("createPlantRequestSchema: Add Plant answers", () => {
  const base = { species, photoPathname: "p" };

  it("requires the last-watered answer", () => {
    expect(createPlantRequestSchema.safeParse(base).success).toBe(false);
    expect(createPlantRequestSchema.safeParse({ ...base, lastWatered: "yesterday" }).success).toBe(false);
  });

  it("accepts partial Growing Conditions", () => {
    const parsed = createPlantRequestSchema.parse({ ...base, lastWatered: "not-sure", growingConditions: { potSize: "small" } });
    expect(parsed.growingConditions).toEqual({ potSize: "small" });
  });

  it("rejects an unknown Growing Conditions value", () => {
    const bad = { ...base, lastWatered: "today", growingConditions: { light: "sunny" } };
    expect(createPlantRequestSchema.safeParse(bad).success).toBe(false);
  });
});

describe("defaultCommonName", () => {
  it("uses the first common name", () => {
    expect(defaultCommonName(species)).toBe("Golden pothos");
  });

  it("falls back to the scientific name", () => {
    expect(defaultCommonName({ ...species, commonNames: [] })).toBe("Epipremnum aureum");
  });
});

describe("logWateringRequestSchema", () => {
  it("allows an empty body for today", () => {
    expect(logWateringRequestSchema.parse({})).toEqual({});
  });

  it("rejects a date that isn't YYYY-MM-DD", () => {
    expect(logWateringRequestSchema.safeParse({ wateredOn: "12/19/2026" }).success).toBe(false);
  });
});
