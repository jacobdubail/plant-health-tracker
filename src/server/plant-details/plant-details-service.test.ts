import { describe, expect, it } from "vitest";
import { defaultCommonName, type SpeciesCandidate } from "@/contracts/species";
import { PlantNotFoundError } from "../waterings/watering-service";
import {
  createPlantDetailsService,
  type PlantChanges,
  type PlantDetailsRecord,
  type PlantDetailsRepository,
} from "./plant-details-service";

const OWNER = "user_owner";

const monstera: SpeciesCandidate = {
  scientificName: "Monstera deliciosa",
  authorship: "Liebm.",
  commonNames: ["Swiss cheese plant"],
  confidence: null,
  gbifId: null,
  powoId: null,
};

interface FakePlant extends PlantDetailsRecord {
  ownerId: string;
  archived: boolean;
}

function fakeRepository() {
  const plants: FakePlant[] = [
    {
      id: "pothos",
      ownerId: OWNER,
      archived: false,
      nickname: "Kitchen Pothos",
      species: { scientificName: "Epipremnum aureum", commonNames: ["Golden pothos"] },
      growingConditions: { light: "low", potMaterial: "terracotta" },
    },
    {
      id: "dead-cactus",
      ownerId: OWNER,
      archived: true,
      nickname: "Spike",
      species: { scientificName: "Cactaceae", commonNames: [] },
      growingConditions: null,
    },
    {
      id: "theirs",
      ownerId: "user_other",
      archived: false,
      nickname: "Theirs",
      species: { scientificName: "Ficus lyrata", commonNames: ["Fiddle-leaf fig"] },
      growingConditions: null,
    },
  ];
  const updates: PlantChanges[] = [];
  const find = (ownerId: string, id: string) => plants.find((p) => p.id === id && p.ownerId === ownerId && !p.archived);

  const repository: PlantDetailsRepository = {
    async load(ownerId, plantId) {
      const plant = find(ownerId, plantId);
      return plant ? { id: plant.id, nickname: plant.nickname, species: plant.species, growingConditions: plant.growingConditions } : null;
    },
    async update(ownerId, plantId, changes) {
      updates.push(changes);
      const plant = find(ownerId, plantId);
      if (!plant) return false;
      if (changes.species) {
        // Like the real upsert: a known Species keeps its stored common names.
        const { scientificName, commonNames } = changes.species;
        const known = plants.find((p) => p.species.scientificName === scientificName)?.species;
        plant.species = { scientificName, commonNames: commonNames.length ? commonNames : (known?.commonNames ?? []) };
      }
      if (changes.nickname !== undefined) plant.nickname = changes.nickname ?? defaultCommonName(plant.species);
      if (changes.growingConditions !== undefined) plant.growingConditions = changes.growingConditions;
      return true;
    },
  };
  return { repository, updates, plants };
}

function setup() {
  const fake = fakeRepository();
  return { ...fake, service: createPlantDetailsService({ repository: fake.repository }) };
}

describe("PlantDetailsService.details", () => {
  it("returns the owner's active Plant", async () => {
    const { service } = setup();
    expect(await service.details(OWNER, "pothos")).toMatchObject({ nickname: "Kitchen Pothos" });
  });

  it.each(["dead-cactus", "theirs", "missing"])("404s for %s", async (plantId) => {
    const { service } = setup();
    await expect(service.details(OWNER, plantId)).rejects.toBeInstanceOf(PlantNotFoundError);
  });
});

describe("PlantDetailsService.update", () => {
  it("changes only the fields sent", async () => {
    const { service, updates } = setup();
    const plant = await service.update(OWNER, "pothos", { nickname: "Shelf Pothos" });
    expect(updates).toEqual([{ nickname: "Shelf Pothos" }]);
    expect(plant).toEqual({
      id: "pothos",
      nickname: "Shelf Pothos",
      species: { scientificName: "Epipremnum aureum", commonNames: ["Golden pothos"] },
      growingConditions: { light: "low", potMaterial: "terracotta" },
    });
  });

  it("changes the Species and leaves the nickname alone", async () => {
    const { service } = setup();
    const plant = await service.update(OWNER, "pothos", { species: monstera });
    expect(plant.species).toEqual({ scientificName: "Monstera deliciosa", commonNames: ["Swiss cheese plant"] });
    expect(plant.nickname).toBe("Kitchen Pothos");
  });

  it("resets a blank nickname to the new Species' common name", async () => {
    const { service } = setup();
    const plant = await service.update(OWNER, "pothos", { nickname: "", species: monstera });
    expect(plant.nickname).toBe("Swiss cheese plant");
  });

  it("resets a blank nickname to the current Species' common name", async () => {
    const { service } = setup();
    expect((await service.update(OWNER, "pothos", { nickname: "  " })).nickname).toBe("Golden pothos");
  });

  it("resets to the stored common name when the search result has none", async () => {
    const { service, updates } = setup();
    const fig = { ...monstera, scientificName: "Ficus lyrata", commonNames: [] };
    const plant = await service.update(OWNER, "pothos", { nickname: "", species: fig });
    expect(updates[0].nickname).toBeNull();
    expect(plant.nickname).toBe("Fiddle-leaf fig");
  });

  it("replaces the Growing Conditions", async () => {
    const { service } = setup();
    const plant = await service.update(OWNER, "pothos", { growingConditions: { light: "bright-indirect" } });
    expect(plant.growingConditions).toEqual({ light: "bright-indirect" });
  });

  it.each([{}, null])("clears the Growing Conditions with %j", async (growingConditions) => {
    const { service, updates } = setup();
    const plant = await service.update(OWNER, "pothos", { growingConditions });
    expect(updates).toEqual([{ growingConditions: null }]);
    expect(plant.growingConditions).toBeNull();
  });

  it.each(["dead-cactus", "theirs", "missing"])("writes nothing for %s", async (plantId) => {
    const { service, updates, plants } = setup();
    const before = structuredClone(plants);
    await expect(service.update(OWNER, plantId, { nickname: "Mine now" })).rejects.toBeInstanceOf(PlantNotFoundError);
    expect(plants).toEqual(before);
    expect(updates).toEqual([]);
  });

  it("404s when the Plant is archived between the read and the write", async () => {
    const { repository } = setup();
    const racing = createPlantDetailsService({ repository: { ...repository, update: async () => false } });
    await expect(racing.update(OWNER, "pothos", { nickname: "Late" })).rejects.toBeInstanceOf(PlantNotFoundError);
  });
});
