import { describe, expect, it } from "vitest";
import { PlantNotFoundError } from "../waterings/watering-service";
import {
  type AssessorNoteRecord,
  type CareNoteRecord,
  type CareRepository,
  createCareService,
  EmptyCareNoteError,
  RecommendationNotFoundError,
} from "./care-service";

const OWNER = "user_owner";
const NOW = new Date("2026-12-19T18:00:00Z");

interface FakePlant {
  id: string;
  ownerId: string;
  archived: boolean;
}
interface FakeRec {
  id: string;
  plantId: string;
  title: string;
  status: "open" | "done" | "dismissed";
  closedAt: Date | null;
  createdAt: Date;
  looksResolved?: boolean;
  notes?: AssessorNoteRecord[];
}
interface FakeNote {
  id: string;
  plantId: string;
  recommendationId: string | null;
  body: string;
  createdAt: Date;
}

const plants: FakePlant[] = [
  { id: "pothos", ownerId: OWNER, archived: false },
  { id: "fern", ownerId: OWNER, archived: false },
  { id: "dead-cactus", ownerId: OWNER, archived: true },
  { id: "theirs", ownerId: "user_other", archived: false },
];

function fakeRepository() {
  const day = (d: number) => new Date(Date.UTC(2026, 11, d, 18));
  const recs: FakeRec[] = [
    {
      id: "repot",
      plantId: "pothos",
      title: "Repot",
      status: "open",
      closedAt: null,
      createdAt: day(3),
      looksResolved: true,
      notes: [{ checkInId: "check-in-2", note: "Still root-bound, more urgent.", at: day(10) }],
    },
    { id: "vent", plantId: "pothos", title: "Move from vent", status: "open", closedAt: null, createdAt: day(1) },
    { id: "old", plantId: "pothos", title: "Fertilize", status: "done", closedAt: day(5), createdAt: day(1) },
    { id: "mist", plantId: "fern", title: "Mist", status: "open", closedAt: null, createdAt: day(2) },
    { id: "cactus-rec", plantId: "dead-cactus", title: "Less water", status: "open", closedAt: null, createdAt: day(2) },
    { id: "their-rec", plantId: "theirs", title: "Theirs", status: "open", closedAt: null, createdAt: day(2) },
  ];
  const notes: FakeNote[] = [];
  const isActive = (ownerId: string, plantId: string) =>
    plants.some((p) => p.id === plantId && p.ownerId === ownerId && !p.archived);

  const repository: CareRepository = {
    async isActivePlant(ownerId, plantId) {
      return isActive(ownerId, plantId);
    },
    async ownsPlant(ownerId, plantId) {
      return plants.some((p) => p.id === plantId && p.ownerId === ownerId);
    },
    async listOpenRecommendations(plantId) {
      return recs
        .filter((r) => r.plantId === plantId && r.status === "open")
        .sort((a, b) => +a.createdAt - +b.createdAt)
        .map(({ id, title, createdAt, looksResolved = false, notes = [] }) => ({ id, title, detail: "", createdAt, looksResolved, notes }));
    },
    async closeRecommendation({ ownerId, plantId, recommendationId, status, closedAt, note }) {
      const rec = recs.find((r) => r.id === recommendationId && r.plantId === plantId && r.status === "open");
      if (!rec || !isActive(ownerId, plantId)) return null;
      rec.status = status;
      rec.closedAt = closedAt;
      if (note) notes.push({ ...note, plantId, recommendationId: rec.id, createdAt: closedAt });
      return { id: rec.id, title: rec.title };
    },
    async insertCareNote(note) {
      notes.push({ ...note, recommendationId: null });
    },
    async listCareNotes(plantId) {
      return notes
        .filter((n) => n.plantId === plantId)
        .sort((a, b) => +b.createdAt - +a.createdAt)
        .map((n): CareNoteRecord => {
          const rec = recs.find((r) => r.id === n.recommendationId);
          return { id: n.id, body: n.body, createdAt: n.createdAt, recommendation: rec ? { id: rec.id, title: rec.title } : null };
        });
    },
    async countOpenRecommendations(ownerId) {
      return recs.filter((r) => r.status === "open" && isActive(ownerId, r.plantId)).length;
    },
  };
  return { repository, recs, notes };
}

function setup(now = NOW) {
  const repo = fakeRepository();
  let n = 0;
  const service = createCareService({ repository: repo.repository, now: () => now, newId: () => `note-${++n}` });
  return { service, ...repo };
}

describe("open Recommendations", () => {
  it("lists a Plant's open Recommendations, oldest first", async () => {
    const { service } = setup();
    expect((await service.openRecommendations(OWNER, "pothos")).map((r) => r.id)).toEqual(["vent", "repot"]);
  });

  it("lists an Archived Plant's, read-only", async () => {
    const { service } = setup();
    expect((await service.openRecommendations(OWNER, "dead-cactus")).map((r) => r.id)).toEqual(["cactus-rec"]);
  });

  it("is not found for someone else's Plant", async () => {
    const { service } = setup();
    await expect(service.openRecommendations(OWNER, "theirs")).rejects.toThrow(PlantNotFoundError);
  });

  it("includes Assessor notes and the looks-resolved flag, and stays open until the owner acts", async () => {
    const { service } = setup();
    const repot = (await service.openRecommendations(OWNER, "pothos")).find((r) => r.id === "repot");
    expect(repot).toMatchObject({ looksResolved: true, notes: [{ checkInId: "check-in-2", note: "Still root-bound, more urgent." }] });

    await service.dismiss(OWNER, "pothos", "repot");
    expect((await service.openRecommendations(OWNER, "pothos")).map((r) => r.id)).toEqual(["vent"]);
  });

  it("counts open Recommendations across the owner's active Plants only", async () => {
    const { service } = setup();
    expect(await service.openRecommendationCount(OWNER)).toBe(3);
  });
});

describe("marking a Recommendation done", () => {
  it("closes it and removes it from the open list", async () => {
    const { service, recs, notes } = setup();
    const result = await service.complete(OWNER, "pothos", "repot");

    expect(result).toEqual({
      recommendation: { id: "repot", title: "Repot", status: "done", closedAt: NOW },
      careNote: null,
    });
    expect(recs.find((r) => r.id === "repot")).toMatchObject({ status: "done", closedAt: NOW });
    expect((await service.openRecommendations(OWNER, "pothos")).map((r) => r.id)).toEqual(["vent"]);
    expect(notes).toEqual([]);
  });

  it("saves the optional note as a Care Note linked to the Recommendation", async () => {
    const { service } = setup();
    const { careNote } = await service.complete(OWNER, "pothos", "repot", "  Repotted into 6in terracotta. ");

    expect(careNote).toEqual({
      id: "note-1",
      body: "Repotted into 6in terracotta.",
      createdAt: NOW,
      recommendation: { id: "repot", title: "Repot" },
    });
    expect(await service.careNotes(OWNER, "pothos")).toEqual([careNote]);
  });

  it("saves no Care Note for a blank note", async () => {
    const { service, notes } = setup();
    expect((await service.complete(OWNER, "pothos", "repot", "   ")).careNote).toBeNull();
    expect(notes).toEqual([]);
  });

  it("is not found, and saves no note, for a closed Recommendation or one on another Plant", async () => {
    const { service, notes } = setup();
    await expect(service.complete(OWNER, "pothos", "old", "note")).rejects.toThrow(RecommendationNotFoundError);
    await expect(service.complete(OWNER, "pothos", "mist", "note")).rejects.toThrow(RecommendationNotFoundError);
    await expect(service.complete(OWNER, "dead-cactus", "cactus-rec")).rejects.toThrow(RecommendationNotFoundError);
    await expect(service.complete(OWNER, "theirs", "their-rec")).rejects.toThrow(RecommendationNotFoundError);
    expect(notes).toEqual([]);
  });

  it("matches ids case-insensitively, as Postgres does for uuids", async () => {
    const { service } = setup();
    await expect(service.complete(OWNER, "POTHOS", "REPOT")).resolves.toMatchObject({ recommendation: { id: "repot" } });
  });
});

describe("dismissing a Recommendation", () => {
  it("closes it as dismissed without a Care Note", async () => {
    const { service, recs, notes } = setup();
    const result = await service.dismiss(OWNER, "pothos", "vent");

    expect(result).toEqual({
      recommendation: { id: "vent", title: "Move from vent", status: "dismissed", closedAt: NOW },
      careNote: null,
    });
    expect(recs.find((r) => r.id === "vent")?.status).toBe("dismissed");
    expect(notes).toEqual([]);
  });

  it("can't dismiss one that is already done", async () => {
    const { service, recs } = setup();
    await service.complete(OWNER, "pothos", "vent");
    await expect(service.dismiss(OWNER, "pothos", "vent")).rejects.toThrow(RecommendationNotFoundError);
    expect(recs.find((r) => r.id === "vent")?.status).toBe("done");
  });
});

describe("Care Notes", () => {
  it("adds a free-text note and lists notes newest first", async () => {
    const repo = fakeRepository();
    let clock = new Date("2026-12-18T18:00:00Z");
    let n = 0;
    const service = createCareService({ repository: repo.repository, now: () => clock, newId: () => `note-${++n}` });

    await service.addCareNote(OWNER, "pothos", "Moved to the east window.");
    clock = NOW;
    await service.complete(OWNER, "pothos", "repot", "Done, roots trimmed.");

    expect(await service.careNotes(OWNER, "pothos")).toEqual([
      { id: "note-2", body: "Done, roots trimmed.", createdAt: NOW, recommendation: { id: "repot", title: "Repot" } },
      { id: "note-1", body: "Moved to the east window.", createdAt: new Date("2026-12-18T18:00:00Z"), recommendation: null },
    ]);
  });

  it("rejects a blank note", async () => {
    const { service, notes } = setup();
    await expect(service.addCareNote(OWNER, "pothos", " \n ")).rejects.toThrow(EmptyCareNoteError);
    expect(notes).toEqual([]);
  });

  it("is not found for an archived or someone else's Plant", async () => {
    const { service, notes } = setup();
    await expect(service.addCareNote(OWNER, "dead-cactus", "hi")).rejects.toThrow(PlantNotFoundError);
    await expect(service.addCareNote(OWNER, "theirs", "hi")).rejects.toThrow(PlantNotFoundError);
    await expect(service.careNotes(OWNER, "theirs")).rejects.toThrow(PlantNotFoundError);
    expect(notes).toEqual([]);
  });
});
