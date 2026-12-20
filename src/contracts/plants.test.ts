import { describe, expect, it } from "vitest";
import {
  createPlantRequestSchema,
  listPlantsResponseSchema,
  logWateringRequestSchema,
  deletePlantRequestSchema,
  plantDetailsResponseSchema,
  plantStatusFilterSchema,
  updatePlantRequestSchema,
} from "./plants";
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

describe("updatePlantRequestSchema", () => {
  it("accepts any one field", () => {
    expect(updatePlantRequestSchema.safeParse({ nickname: "Shelf Pothos" }).success).toBe(true);
    expect(updatePlantRequestSchema.safeParse({ species }).success).toBe(true);
    expect(updatePlantRequestSchema.safeParse({ growingConditions: null }).success).toBe(true);
  });

  it("rejects an empty edit", () => {
    expect(updatePlantRequestSchema.safeParse({}).success).toBe(false);
  });

  it("rejects fields it doesn't edit", () => {
    expect(updatePlantRequestSchema.safeParse({ nickname: "x", archived: true }).success).toBe(false);
  });

  it("trims the nickname and keeps a blank one blank", () => {
    expect(updatePlantRequestSchema.parse({ nickname: "  " }).nickname).toBe("");
  });

  it("rejects an overlong nickname and an unknown Growing Condition", () => {
    expect(updatePlantRequestSchema.safeParse({ nickname: "x".repeat(81) }).success).toBe(false);
    expect(updatePlantRequestSchema.safeParse({ growingConditions: { light: "sunny" } }).success).toBe(false);
  });
});

describe("plantDetailsResponseSchema", () => {
  it("accepts a Plant with no Growing Conditions", () => {
    const plant = {
      id: crypto.randomUUID(),
      nickname: "Kitchen Pothos",
      species: { scientificName: "Epipremnum aureum", commonNames: [] },
      growingConditions: null,
    };
    expect(plantDetailsResponseSchema.parse({ plant })).toEqual({ plant });
  });
});

describe("Plant lifecycle contracts", () => {
  it("defaults the list filter to active and rejects anything else", () => {
    expect(plantStatusFilterSchema.parse(undefined)).toBe("active");
    expect(plantStatusFilterSchema.parse("archived")).toBe("archived");
    expect(plantStatusFilterSchema.safeParse("any").success).toBe(false);
  });

  it("requires the typed nickname to delete, and nothing else", () => {
    expect(deletePlantRequestSchema.safeParse({}).success).toBe(false);
    expect(deletePlantRequestSchema.safeParse({ confirmNickname: "Spike", force: true }).success).toBe(false);
    expect(deletePlantRequestSchema.parse({ confirmNickname: "Spike" })).toEqual({ confirmNickname: "Spike" });
  });
});
