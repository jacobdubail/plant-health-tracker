import { describe, expect, it } from "vitest";
import { planWatering } from "@/domain/plant-schedules";
import {
  createWateringService,
  FutureWateringError,
  PlantNotFoundError,
  WateringNotFoundError,
  type WateringRecord,
  type WateringRepository,
} from "./watering-service";

const OWNER = "user_owner";
const TZ = "America/Los_Angeles";
// 2026-12-19 10:00 in Los Angeles.
const NOW = new Date("2026-12-19T18:00:00Z");

interface FakePlant {
  id: string;
  ownerId: string;
  archived: boolean;
}

function fakeRepository(plantList: FakePlant[], seed: Omit<WateringRecord, "id" | "createdAt">[] = []) {
  let next = 0;
  const rows: WateringRecord[] = seed.map((w) => ({ ...w, id: `w${next++}`, createdAt: NOW }));
  const isActive = (ownerId: string, id: string) =>
    plantList.some((p) => p.id === id && p.ownerId === ownerId && !p.archived);
  const inserts: string[][] = [];

  const repository: WateringRepository = {
    async findActivePlantIds(ownerId, ids) {
      return ids.filter((id) => isActive(ownerId, id));
    },
    async ownsPlant(ownerId, id) {
      return plantList.some((p) => p.id === id && p.ownerId === ownerId);
    },
    async insertWaterings(ids, wateredOn) {
      inserts.push(ids);
      for (const plantId of ids) {
        if (!rows.some((r) => r.plantId === plantId && r.wateredOn === wateredOn)) {
          rows.push({ id: `w${next++}`, plantId, wateredOn, createdAt: NOW });
        }
      }
      return rows.filter((r) => ids.includes(r.plantId) && r.wateredOn === wateredOn);
    },
    async listWaterings(plantId) {
      return rows.filter((r) => r.plantId === plantId).sort((a, b) => b.wateredOn.localeCompare(a.wateredOn));
    },
    async deleteWatering(ownerId, plantId, wateringId) {
      const i = rows.findIndex((r) => r.id === wateringId && r.plantId === plantId);
      if (i === -1 || !isActive(ownerId, plantId)) return false;
      rows.splice(i, 1);
      return true;
    },
  };
  return { repository, rows, inserts };
}

const plants: FakePlant[] = [
  { id: "pothos", ownerId: OWNER, archived: false },
  { id: "fern", ownerId: OWNER, archived: false },
  { id: "dead-cactus", ownerId: OWNER, archived: true },
  { id: "someone-elses", ownerId: "user_other", archived: false },
];

function service(repository: WateringRepository) {
  return createWateringService({ repository, timeZoneOf: async () => TZ, now: () => NOW });
}

describe("logWaterings", () => {
  it("logs one Watering per Plant for today in the owner's timezone", async () => {
    const { repository } = fakeRepository(plants);
    const logged = await service(repository).logWaterings(OWNER, ["pothos", "fern"]);
    expect(logged.map((w) => [w.plantId, w.wateredOn])).toEqual([
      ["pothos", "2026-12-19"],
      ["fern", "2026-12-19"],
    ]);
  });

  it("uses the owner's date, not UTC, late in the evening", async () => {
    const { repository } = fakeRepository(plants);
    // 2026-12-20 05:00 UTC is still the 19th in Los Angeles.
    const late = createWateringService({ repository, timeZoneOf: async () => TZ, now: () => new Date("2026-12-20T05:00:00Z") });
    const [w] = await late.logWaterings(OWNER, ["pothos"]);
    expect(w.wateredOn).toBe("2026-12-19");
  });

  it("keeps one Watering when a Plant is already logged that day", async () => {
    const { repository, rows } = fakeRepository(plants, [{ plantId: "pothos", wateredOn: "2026-12-19" }]);
    const logged = await service(repository).logWaterings(OWNER, ["pothos", "fern", "pothos"]);
    expect(logged).toHaveLength(2);
    expect(rows.filter((r) => r.plantId === "pothos")).toHaveLength(1);
  });

  it("matches Plant ids case-insensitively, as Postgres does", async () => {
    const { repository } = fakeRepository([{ id: "abc-def", ownerId: OWNER, archived: false }]);
    const [w] = await service(repository).logWaterings(OWNER, ["ABC-DEF"]);
    expect(w.plantId).toBe("abc-def");
    expect(await service(repository).history(OWNER, "ABC-DEF")).toHaveLength(1);
  });

  it("logs nothing when any Plant is archived, unknown or not the owner's", async () => {
    const { repository, inserts } = fakeRepository(plants);
    const attempt = service(repository).logWaterings(OWNER, ["pothos", "dead-cactus", "someone-elses", "nope"]);
    await expect(attempt).rejects.toThrow(PlantNotFoundError);
    await attempt.catch((e: PlantNotFoundError) => expect(e.plantIds).toEqual(["dead-cactus", "someone-elses", "nope"]));
    expect(inserts).toEqual([]);
  });

  it("accepts a past date and rejects a future one", async () => {
    const { repository } = fakeRepository(plants);
    const s = service(repository);
    expect((await s.logWaterings(OWNER, ["pothos"], "2026-12-17"))[0].wateredOn).toBe("2026-12-17");
    await expect(s.logWaterings(OWNER, ["pothos"], "2026-12-20")).rejects.toThrow(FutureWateringError);
  });
});

describe("history", () => {
  it("lists a Plant's Waterings newest first", async () => {
    const { repository } = fakeRepository(plants, [
      { plantId: "pothos", wateredOn: "2026-12-06" },
      { plantId: "pothos", wateredOn: "2026-12-16" },
      { plantId: "fern", wateredOn: "2026-12-18" },
      { plantId: "pothos", wateredOn: "2026-12-09" },
    ]);
    const history = await service(repository).history(OWNER, "pothos");
    expect(history.map((w) => w.wateredOn)).toEqual(["2026-12-16", "2026-12-09", "2026-12-06"]);
  });

  it("keeps an Archived Plant's history viewable", async () => {
    const { repository } = fakeRepository(plants, [{ plantId: "dead-cactus", wateredOn: "2026-11-01" }]);
    expect((await service(repository).history(OWNER, "dead-cactus")).map((w) => w.wateredOn)).toEqual(["2026-11-01"]);
  });

  it("is not found for someone else's Plant", async () => {
    const { repository } = fakeRepository(plants);
    await expect(service(repository).history(OWNER, "someone-elses")).rejects.toThrow(PlantNotFoundError);
  });
});

describe("undo", () => {
  it("removes the Watering so the next due date counts from the prior one", async () => {
    const { repository, rows } = fakeRepository(plants, [
      { plantId: "pothos", wateredOn: "2026-12-09" },
      { plantId: "pothos", wateredOn: "2026-12-16" },
    ]);
    const s = service(repository);
    const dueOn = async () => {
      const [latest] = await s.history(OWNER, "pothos");
      const plan = planWatering(
        [
          {
            id: "pothos",
            createdAt: new Date("2026-11-01T18:00:00Z"),
            carePlan: { intervalDays: 7, toleranceDays: 0 },
            lastWateredOn: latest?.wateredOn ?? null,
            firstDueOn: null,
            lastCheckInAt: null,
          },
        ],
        { wateringWeekdays: [0, 1, 2, 3, 4, 5, 6], timeZone: TZ },
        NOW,
      );
      return plan.byPlant.get("pothos")!.dueOn;
    };

    expect(await dueOn()).toBe("2026-12-23");
    const latest = rows.find((r) => r.wateredOn === "2026-12-16")!;
    await s.undo(OWNER, "pothos", latest.id);
    expect(await dueOn()).toBe("2026-12-16");
  });

  it("is not found for a Watering on another Plant, an archived Plant or someone else's", async () => {
    const { repository, rows } = fakeRepository(plants, [
      { plantId: "fern", wateredOn: "2026-12-16" },
      { plantId: "dead-cactus", wateredOn: "2026-12-16" },
      { plantId: "someone-elses", wateredOn: "2026-12-16" },
    ]);
    const s = service(repository);
    const [fern, cactus, theirs] = rows;
    await expect(s.undo(OWNER, "pothos", fern.id)).rejects.toThrow(WateringNotFoundError);
    await expect(s.undo(OWNER, "dead-cactus", cactus.id)).rejects.toThrow(WateringNotFoundError);
    await expect(s.undo(OWNER, "someone-elses", theirs.id)).rejects.toThrow(WateringNotFoundError);
    expect(rows).toHaveLength(3);
  });
});
