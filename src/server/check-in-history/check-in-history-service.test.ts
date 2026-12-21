import { describe, expect, it } from "vitest";
import { PlantNotFoundError } from "../waterings/watering-service";
import {
  type CheckInDetailRecord,
  type CheckInHistoryRepository,
  CheckInNotFoundError,
  createCheckInHistoryService,
} from "./check-in-history-service";

const OWNER = "user_owner";
const day = (d: number) => new Date(Date.UTC(2026, 11, d, 18));

const plants = [
  { id: "pothos", ownerId: OWNER, nickname: "Kitchen Pothos" },
  { id: "old-fern", ownerId: OWNER, nickname: "Old Fern" }, // archived; history stays viewable
  { id: "theirs", ownerId: "user_other", nickname: "Theirs" },
];

const checkIns: CheckInDetailRecord[] = [
  {
    id: "second",
    takenAt: day(19),
    photoPathname: "photos/o/b.jpg",
    photoVariants: "webp",
    photoFocus: { x: 0.3, y: 0.6 },
    status: "struggling",
    summary: "More yellow leaves.",
    issues: [{ title: "Yellowing", detail: "Four leaves." }],
    comparison: "Yellowing has spread since Dec 3.",
    plant: { id: "pothos", nickname: "Kitchen Pothos" },
  },
  {
    id: "first",
    takenAt: day(3),
    photoPathname: "photos/o/a.jpg",
    photoVariants: null,
    photoFocus: null,
    status: "ok",
    summary: "A few yellow leaves.",
    issues: [],
    comparison: null,
    plant: { id: "pothos", nickname: "Kitchen Pothos" },
  },
  {
    id: "their-check-in",
    takenAt: day(4),
    photoPathname: "photos/x/c.jpg",
    photoVariants: null,
    photoFocus: null,
    status: "ok",
    summary: "",
    issues: [],
    comparison: null,
    plant: { id: "theirs", nickname: "Theirs" },
  },
];

const links = (pathname: string, focus: { x: number; y: number } | null = null) => ({
  full: `https://signed.example/${pathname}`,
  large: `https://signed.example/${pathname}?w=1200`,
  thumb: `https://signed.example/${pathname}?w=400`,
  focus,
});

function setup() {
  const signed: { pathname: string; variants: string | null; focus: { x: number; y: number } | null }[][] = [];
  const repository: CheckInHistoryRepository = {
    async isOwnedPlant(ownerId, plantId) {
      return plants.some((p) => p.id === plantId && p.ownerId === ownerId);
    },
    async listCheckIns(plantId) {
      return checkIns
        .filter((c) => c.plant.id === plantId)
        .sort((a, b) => +a.takenAt - +b.takenAt)
        .map(({ id, takenAt, photoPathname, photoVariants, photoFocus, status }) => ({ id, takenAt, photoPathname, photoVariants, photoFocus, status }));
    },
    async findCheckIn(ownerId, plantId, checkInId) {
      const owned = plants.some((p) => p.id === plantId && p.ownerId === ownerId);
      const found = checkIns.find((c) => c.id === checkInId && c.plant.id === plantId);
      return owned && found ? found : null;
    },
  };
  const service = createCheckInHistoryService({
    repository,
    async signPhotos(photos) {
      signed.push([...photos]);
      return new Map(photos.map(({ pathname, focus }) => [pathname, links(pathname, focus)]));
    },
  });
  return { service, signed };
}

describe("Check-in History: timeline", () => {
  it("lists a Plant's Check-ins oldest first with date, status and signed photo links", async () => {
    const { service } = setup();
    expect(await service.timeline(OWNER, "pothos")).toEqual([
      { id: "first", takenAt: day(3), status: "ok", photo: links("photos/o/a.jpg") },
      { id: "second", takenAt: day(19), status: "struggling", photo: links("photos/o/b.jpg", { x: 0.3, y: 0.6 }) },
    ]);
  });

  it("signs every photo in one batch", async () => {
    const { service, signed } = setup();
    await service.timeline(OWNER, "pothos");
    expect(signed).toEqual([
      [
        { pathname: "photos/o/a.jpg", variants: null, focus: null },
        { pathname: "photos/o/b.jpg", variants: "webp", focus: { x: 0.3, y: 0.6 } },
      ],
    ]);
  });

  it("keeps an archived Plant's history and is empty when it has no Check-ins", async () => {
    const { service } = setup();
    expect(await service.timeline(OWNER, "old-fern")).toEqual([]);
  });

  it("is not found for someone else's or an unknown Plant", async () => {
    const { service, signed } = setup();
    await expect(service.timeline(OWNER, "theirs")).rejects.toThrow(PlantNotFoundError);
    await expect(service.timeline(OWNER, "nope")).rejects.toThrow(PlantNotFoundError);
    expect(signed).toEqual([]);
  });
});

describe("Check-in History: a past Check-in", () => {
  it("shows the photo and the Health Assessment as written at the time", async () => {
    const { service } = setup();
    expect(await service.checkIn(OWNER, "pothos", "second")).toEqual({
      id: "second",
      takenAt: day(19),
      photo: links("photos/o/b.jpg", { x: 0.3, y: 0.6 }),
      status: "struggling",
      summary: "More yellow leaves.",
      issues: [{ title: "Yellowing", detail: "Four leaves." }],
      comparison: "Yellowing has spread since Dec 3.",
      plant: { id: "pothos", nickname: "Kitchen Pothos" },
    });
  });

  it("matches ids case-insensitively", async () => {
    const { service } = setup();
    expect((await service.checkIn(OWNER, "POTHOS", "FIRST")).id).toBe("first");
  });

  it("is not found on another Plant, for someone else's Plant, or when unknown", async () => {
    const { service, signed } = setup();
    await expect(service.checkIn(OWNER, "old-fern", "first")).rejects.toThrow(CheckInNotFoundError);
    await expect(service.checkIn(OWNER, "theirs", "their-check-in")).rejects.toThrow(CheckInNotFoundError);
    await expect(service.checkIn(OWNER, "pothos", "nope")).rejects.toThrow(CheckInNotFoundError);
    expect(signed).toEqual([]);
  });
});
