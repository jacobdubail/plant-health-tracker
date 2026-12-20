import { describe, expect, it } from "vitest";
import { PlantNotFoundError } from "../waterings/watering-service";
import {
  createPlantLifecycleService,
  DeleteNotConfirmedError,
  PlantNotArchivedError,
  type PlantLifecycleRepository,
} from "./plant-lifecycle-service";

const OWNER = "user_owner";
const mine = (name: string) => `photos/${OWNER}/${name}.jpg`;

interface FakePlant {
  id: string;
  ownerId: string;
  nickname: string;
  archived: boolean;
  photos: string[];
}

function setup({ failPhotos = false } = {}) {
  const plants: FakePlant[] = [
    { id: "pothos", ownerId: OWNER, nickname: "Kitchen Pothos", archived: false, photos: [mine("p1")] },
    {
      id: "dead-cactus",
      ownerId: OWNER,
      nickname: "Spike",
      archived: true,
      photos: [mine("c1"), mine("c2"), mine("c2"), "photos/user_other/stray.jpg"],
    },
    { id: "theirs", ownerId: "user_other", nickname: "Theirs", archived: true, photos: ["photos/user_other/t.jpg"] },
  ];
  const deletedPhotos: string[][] = [];
  const find = (ownerId: string, id: string) => plants.find((p) => p.id === id && p.ownerId === ownerId);

  const repository: PlantLifecycleRepository = {
    async setArchived(ownerId, plantId, archived) {
      const plant = find(ownerId, plantId);
      if (plant) plant.archived = archived;
      return Boolean(plant);
    },
    async loadForDelete(ownerId, plantId) {
      const plant = find(ownerId, plantId);
      return plant ? { nickname: plant.nickname, archived: plant.archived, photoPathnames: plant.photos } : null;
    },
    async deleteArchivedPlant(ownerId, plantId) {
      const plant = find(ownerId, plantId);
      if (!plant?.archived) return false;
      plants.splice(plants.indexOf(plant), 1);
      return true;
    },
  };
  const service = createPlantLifecycleService({
    repository,
    async deletePhotos(pathnames) {
      if (failPhotos) throw new Error("Blob unavailable");
      deletedPhotos.push(pathnames);
    },
  });
  return { service, plants, deletedPhotos };
}

describe("archive and unarchive", () => {
  it("archives and unarchives the owner's Plant, idempotently", async () => {
    const { service, plants } = setup();
    await service.archive(OWNER, "pothos");
    await service.archive(OWNER, "pothos");
    expect(plants[0].archived).toBe(true);
    await service.unarchive(OWNER, "POTHOS");
    expect(plants[0].archived).toBe(false);
  });

  it("is not found for someone else's Plant", async () => {
    const { service, plants } = setup();
    await expect(service.unarchive(OWNER, "theirs")).rejects.toThrow(PlantNotFoundError);
    expect(plants[2].archived).toBe(true);
  });
});

describe("deletePermanently", () => {
  it("deletes the Archived Plant and its own photos once the nickname matches", async () => {
    const { service, plants, deletedPhotos } = setup();
    expect(await service.deletePermanently(OWNER, "dead-cactus", " Spike ")).toEqual({ photosDeleted: 2 });
    expect(deletedPhotos).toEqual([[mine("c1"), mine("c2")]]);
    expect(plants.map((p) => p.id)).toEqual(["pothos", "theirs"]);
  });

  it("refuses an active Plant, so history is never lost in one step", async () => {
    const { service, plants, deletedPhotos } = setup();
    await expect(service.deletePermanently(OWNER, "pothos", "Kitchen Pothos")).rejects.toThrow(PlantNotArchivedError);
    expect(plants).toHaveLength(3);
    expect(deletedPhotos).toEqual([]);
  });

  it.each(["", "spike", "Spike!"])("refuses a nickname that doesn't match: %j", async (typed) => {
    const { service, plants, deletedPhotos } = setup();
    await expect(service.deletePermanently(OWNER, "dead-cactus", typed)).rejects.toThrow(DeleteNotConfirmedError);
    expect(plants).toHaveLength(3);
    expect(deletedPhotos).toEqual([]);
  });

  it("is not found for someone else's Plant", async () => {
    const { service, plants, deletedPhotos } = setup();
    await expect(service.deletePermanently(OWNER, "theirs", "Theirs")).rejects.toThrow(PlantNotFoundError);
    expect(plants).toHaveLength(3);
    expect(deletedPhotos).toEqual([]);
  });

  it("keeps the records when the photos can't be deleted, so a retry finishes", async () => {
    const { service, plants } = setup({ failPhotos: true });
    await expect(service.deletePermanently(OWNER, "dead-cactus", "Spike")).rejects.toThrow("Blob unavailable");
    expect(plants.map((p) => p.id)).toContain("dead-cactus");
  });
});
