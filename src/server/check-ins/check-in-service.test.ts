import { describe, expect, it } from "vitest";
import type { SpeciesCandidate } from "@/contracts/species";
import type { AssessmentInput, HealthAssessment, HealthAssessor } from "../health/health-assessor";
import { PlantNotFoundError } from "../waterings/watering-service";
import {
  type AddPlantInput,
  type CheckInContext,
  type CheckInInput,
  CheckInPhotoNotFoundError,
  createCheckInService,
  type CheckInPhotos,
  type CheckInRepository,
  type NewCheckInRecord,
  type NewPlantRecord,
  type SpeciesCheck,
} from "./check-in-service";

const pothos: SpeciesCandidate = {
  scientificName: "Epipremnum aureum",
  authorship: "",
  commonNames: ["Golden pothos"],
  confidence: 0.9,
  gbifId: null,
  powoId: null,
};

const accepted: HealthAssessment = {
  verdict: "ok",
  status: "struggling",
  focus: { x: 0.4, y: 0.55 },
  summary: "Some yellow leaves.",
  issues: [{ title: "Yellowing", detail: "Lower leaves are yellow." }],
  comparison: null,
  carePlanRevision: { intervalDays: 9, toleranceDays: 2, rationale: "winter, slower growth" },
  newRecommendations: [
    { title: "Repot", detail: "Roots are circling." },
    { title: "repot ", detail: "Duplicate from the model." },
  ],
  recommendationNotes: [],
  looksResolved: [],
};

function fakeAssessor(result: HealthAssessment) {
  const calls: AssessmentInput[] = [];
  const assessor: HealthAssessor = {
    async assess(input) {
      calls.push(input);
      return result;
    },
  };
  return { assessor, calls };
}

function fakeRepository(context: CheckInContext | null = null) {
  const saved: NewPlantRecord[] = [];
  const checkIns: NewCheckInRecord[] = [];
  const contextRequests: [string, string][] = [];
  const repository: CheckInRepository = {
    async createPlantWithFirstCheckIn(record) {
      saved.push(record);
      return {
        plantId: "plant-1",
        checkInId: "check-in-1",
        recommendations: record.recommendations.map((r, i) => ({ id: `rec-${i}`, ...r })),
      };
    },
    async loadCheckInContext(ownerId, plantId) {
      contextRequests.push([ownerId, plantId]);
      return context;
    },
    async saveCheckIn(record) {
      checkIns.push(record);
      return {
        checkInId: "check-in-2",
        recommendations: record.recommendations.map((r, i) => ({ id: `new-rec-${i}`, ...r })),
      };
    },
  };
  return { repository, saved, checkIns, contextRequests };
}

function fakeSpeciesCheck(candidates: SpeciesCandidate[] | Error = []) {
  const calls: Blob[] = [];
  const speciesCheck: SpeciesCheck = {
    async identify(photo) {
      calls.push(photo);
      if (candidates instanceof Error) throw candidates;
      return candidates;
    },
  };
  return { speciesCheck, calls };
}

function fakePhotos(pathnames: string[]) {
  const stored = new Set(pathnames);
  const photos: CheckInPhotos = {
    async read(pathname) {
      return stored.has(pathname) ? new Blob([new Uint8Array([1])], { type: "image/jpeg" }) : null;
    },
    async remove(pathname) {
      stored.delete(pathname);
    },
  };
  return { photos, stored };
}

const photoPathname = "photos/owner/a.jpg";
// 06:30 UTC on Dec 20 is still Dec 19 in Los Angeles.
const now = () => new Date("2026-12-20T06:30:00Z");

function setup(assessment: HealthAssessment) {
  const { assessor, calls } = fakeAssessor(assessment);
  const { repository, saved } = fakeRepository();
  const { photos, stored } = fakePhotos([photoPathname]);
  const { speciesCheck } = fakeSpeciesCheck();
  const service = createCheckInService({ assessor, assessorModel: "test-model", repository, photos, speciesCheck, now });
  return { service, calls, saved, stored };
}

const addPothos: AddPlantInput = {
  ownerId: "owner",
  timeZone: "America/Los_Angeles",
  wateringWeekdays: [0, 3],
  species: pothos,
  photoPathname,
  lastWatered: "few-days-ago",
};

describe("Check-in Service: adding a Plant", () => {
  it("saves the Plant with its first Check-in, Health Assessment, Care Plan and Recommendations", async () => {
    const { service, saved } = setup(accepted);
    const result = await service.addPlant({ ...addPothos, nickname: "Kitchen Pothos" });

    expect(result).toMatchObject({
      kind: "accepted",
      plantId: "plant-1",
      nickname: "Kitchen Pothos",
      assessment: { status: "struggling", issues: [{ title: "Yellowing" }] },
      carePlan: { intervalDays: 9, toleranceDays: 2, rationale: "winter, slower growth" },
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      ownerId: "owner",
      nickname: "Kitchen Pothos",
      photoPathname,
      photoFocus: { x: 0.4, y: 0.55 },
      assessment: { status: "struggling", model: "test-model" },
      carePlan: { intervalDays: 9, toleranceDays: 2 },
    });
  });

  it("does not save duplicate Recommendations from one Assessment", async () => {
    const { service, saved } = setup(accepted);
    await service.addPlant(addPothos);
    expect(saved[0].recommendations.map((r) => r.title)).toEqual(["Repot"]);
  });

  it("defaults the nickname to the Species' common name", async () => {
    const { service, saved } = setup(accepted);
    await service.addPlant({ ...addPothos, nickname: "  " });
    expect(saved[0].nickname).toBe("Golden pothos");
  });

  it("assesses the photo with the confirmed Species, owner-local date and season", async () => {
    const { service, calls } = setup(accepted);
    await service.addPlant(addPothos);
    expect(calls[0]).toMatchObject({
      species: { scientificName: "Epipremnum aureum" },
      today: "2026-12-19",
      season: "winter",
      previous: null,
      currentCarePlan: null,
    });
  });

  it("passes Growing Conditions to the Assessor and saves them on the Plant", async () => {
    const { service, calls, saved } = setup(accepted);
    await service.addPlant({ ...addPothos, growingConditions: { light: "bright-indirect", drainage: "no-hole" } });
    expect(calls[0].growingConditions).toEqual({ light: "bright, indirect light", drainage: "no drainage hole" });
    expect(saved[0].growingConditions).toEqual({ light: "bright-indirect", drainage: "no-hole" });
  });

  it("records no Growing Conditions when the step is skipped", async () => {
    const { service, calls, saved } = setup(accepted);
    await service.addPlant({ ...addPothos, growingConditions: {} });
    expect(calls[0].growingConditions).toBeNull();
    expect(saved[0].growingConditions).toBeNull();
  });

  it("seeds the first Watering from the last-watered answer, in the owner's timezone", async () => {
    const { service, saved } = setup(accepted);
    await service.addPlant(addPothos);
    // Today is Sat Dec 19 in Los Angeles; "2–3 days ago" counts from the earlier end.
    expect(saved[0].firstWatering).toEqual({ kind: "watered", wateredOn: "2026-12-16" });
  });

  it("makes a Plant whose last Watering is unknown due on the next Watering Day", async () => {
    const { service, saved } = setup(accepted);
    await service.addPlant({ ...addPothos, lastWatered: "not-sure" });
    expect(saved[0].firstWatering).toEqual({ kind: "unknown", dueOn: "2026-12-20" });
  });

  it("rejects an unusable photo with its reason and saves nothing", async () => {
    const { service, saved, stored } = setup({ verdict: "unusable", reason: "Too dark to see the leaves." });
    const result = await service.addPlant(addPothos);

    expect(result).toEqual({ kind: "rejected", verdict: "unusable", reason: "Too dark to see the leaves." });
    expect(saved).toEqual([]);
    expect(stored.has(photoPathname)).toBe(false);
  });

  it("rejects a wrong-plant photo with its reason and saves nothing", async () => {
    const { service, saved, stored } = setup({ verdict: "wrong_plant", reason: "This looks like a fern." });
    const result = await service.addPlant(addPothos);

    expect(result).toEqual({ kind: "rejected", verdict: "wrong_plant", reason: "This looks like a fern." });
    expect(saved).toEqual([]);
    expect(stored.has(photoPathname)).toBe(false);
  });

  it("fails before assessing when the photo is missing", async () => {
    const { service, calls, saved } = setup(accepted);
    await expect(service.addPlant({ ...addPothos, photoPathname: "photos/owner/missing.jpg" })).rejects.toBeInstanceOf(
      CheckInPhotoNotFoundError,
    );
    expect(calls).toEqual([]);
    expect(saved).toEqual([]);
  });

  it("saves nothing when the Assessor fails", async () => {
    const { repository, saved } = fakeRepository();
    const { photos, stored } = fakePhotos([photoPathname]);
    const service = createCheckInService({
      assessor: { assess: () => Promise.reject(new Error("gateway down")) },
      assessorModel: "m",
      repository,
      photos,
      speciesCheck: fakeSpeciesCheck().speciesCheck,
      now,
    });
    await expect(service.addPlant(addPothos)).rejects.toThrow("gateway down");
    expect(saved).toEqual([]);
    // The photo survives so the owner can retry without re-uploading.
    expect(stored.has(photoPathname)).toBe(true);
  });
});

const previousPathname = "photos/owner/previous.jpg";

const pothosContext: CheckInContext = {
  species: { scientificName: "Epipremnum aureum", commonNames: ["Golden pothos"] },
  growingConditions: { light: "low", potMaterial: "terracotta" },
  currentCarePlan: { intervalDays: 7, toleranceDays: 2, rationale: "Typical for a pothos." },
  previous: {
    photoPathname: previousPathname,
    // 05:00 UTC on Dec 4 is still Dec 3 in Los Angeles.
    takenAt: new Date("2026-12-04T05:00:00Z"),
    status: "ok",
    summary: "A few yellow leaves.",
    issues: [{ title: "Yellowing", detail: "Two lower leaves." }],
  },
  openRecommendations: [
    { id: "rec-open", title: "Repot", detail: "Roots are circling." },
    { id: "rec-mist", title: "Raise humidity", detail: "Mist or use a tray." },
  ],
};

const later: HealthAssessment = {
  verdict: "ok",
  status: "struggling",
  focus: { x: 0.62, y: 0.3 },
  summary: "More yellow leaves.",
  issues: [{ title: "Yellowing", detail: "Spread to four leaves." }],
  comparison: "Yellowing has spread since Dec 3.",
  carePlanRevision: { intervalDays: 10, toleranceDays: 3, rationale: "Winter, slower growth." },
  newRecommendations: [
    { title: " repot", detail: "Same as the open one." },
    { title: "Move away from the vent", detail: "Dry air from the heater." },
    { title: "Move away from the vent ", detail: "Duplicate in one Assessment." },
  ],
  recommendationNotes: [{ recommendationId: "rec-open", note: "More urgent." }],
  looksResolved: ["rec-mist"],
};

const checkInPothos: CheckInInput = {
  ownerId: "owner",
  plantId: "plant-1",
  photoPathname,
  timeZone: "America/Los_Angeles",
};

function setupCheckIn({
  assessment = later,
  context = pothosContext,
  stored = [photoPathname, previousPathname],
  identified = [],
}: {
  assessment?: HealthAssessment;
  context?: CheckInContext | null;
  stored?: string[];
  identified?: SpeciesCandidate[] | Error;
} = {}) {
  const { assessor, calls } = fakeAssessor(assessment);
  const repo = fakeRepository(context);
  const { photos, stored: photoStore } = fakePhotos(stored);
  const { speciesCheck, calls: identifyCalls } = fakeSpeciesCheck(identified);
  const service = createCheckInService({
    assessor,
    assessorModel: "test-model",
    repository: repo.repository,
    photos,
    speciesCheck,
    now,
  });
  return { service, calls, photoStore, identifyCalls, ...repo };
}

describe("Check-in Service: a later Check-in", () => {
  it("gives the Assessor the previous Check-in, Care Plan, open Recommendations, Growing Conditions, date and season", async () => {
    const { service, calls, contextRequests } = setupCheckIn();
    await service.checkIn(checkInPothos);

    expect(contextRequests).toEqual([["owner", "plant-1"]]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      species: { scientificName: "Epipremnum aureum" },
      growingConditions: { light: "low light", "pot material": "terracotta" },
      currentCarePlan: { intervalDays: 7, toleranceDays: 2 },
      previous: {
        takenOn: "2026-12-03",
        status: "ok",
        summary: "A few yellow leaves.",
        issues: [{ title: "Yellowing" }],
      },
      openRecommendations: pothosContext.openRecommendations,
      today: "2026-12-19",
      season: "winter",
    });
    expect(calls[0].previous?.photo).toBeInstanceOf(Blob);
  });

  it("applies a Care Plan revision and records it with its rationale", async () => {
    const { service, checkIns } = setupCheckIn();
    const result = await service.checkIn(checkInPothos);

    expect(checkIns).toHaveLength(1);
    expect(checkIns[0]).toMatchObject({
      plantId: "plant-1",
      photoPathname,
      photoFocus: { x: 0.62, y: 0.3 },
      takenAt: now(),
      assessment: { status: "struggling", comparison: "Yellowing has spread since Dec 3.", model: "test-model" },
      carePlanRevision: { intervalDays: 10, toleranceDays: 3, rationale: "Winter, slower growth." },
    });
    expect(result).toMatchObject({
      kind: "accepted",
      checkInId: "check-in-2",
      assessment: { comparison: "Yellowing has spread since Dec 3." },
      carePlanRevision: { intervalDays: 10, toleranceDays: 3 },
    });
  });

  it("keeps the current Care Plan when the Assessment doesn't revise it", async () => {
    const { service, checkIns } = setupCheckIn({ assessment: { ...later, carePlanRevision: null } });
    const result = await service.checkIn(checkInPothos);
    expect(checkIns[0].carePlanRevision).toBeNull();
    expect(result).toMatchObject({ kind: "accepted", carePlanRevision: null });
  });

  it("does not duplicate an open Recommendation or repeat one within the Assessment", async () => {
    const { service, checkIns } = setupCheckIn();
    const result = await service.checkIn(checkInPothos);
    expect(checkIns[0].recommendations.map((r) => r.title)).toEqual(["Move away from the vent"]);
    expect(result.kind === "accepted" && result.recommendations.map((r) => r.id)).toEqual(["new-rec-0"]);
  });

  it("appends the Assessor's notes to open Recommendations", async () => {
    const { service, checkIns } = setupCheckIn();
    await service.checkIn(checkInPothos);
    expect(checkIns[0].recommendationNotes).toEqual([{ recommendationId: "rec-open", note: "More urgent." }]);
  });

  it("flags a Recommendation as looking resolved without closing it", async () => {
    const { service, checkIns } = setupCheckIn();
    const result = await service.checkIn(checkInPothos);
    expect(checkIns[0].looksResolved).toEqual(["rec-mist"]);
    expect(result.kind === "accepted" && result.recommendations.map((r) => r.title)).toEqual(["Move away from the vent"]);
  });

  it("drops notes and flags for Recommendations that aren't open, and blank notes", async () => {
    const { service, checkIns } = setupCheckIn({
      assessment: {
        ...later,
        recommendationNotes: [
          { recommendationId: "rec-open", note: "  Still root-bound.  " },
          { recommendationId: "rec-mist", note: "   " },
          { recommendationId: "rec-closed", note: "Not open any more." },
        ],
        looksResolved: ["rec-mist", "rec-mist", "rec-closed"],
      },
    });
    await service.checkIn(checkInPothos);
    expect(checkIns[0].recommendationNotes).toEqual([{ recommendationId: "rec-open", note: "Still root-bound." }]);
    expect(checkIns[0].looksResolved).toEqual(["rec-mist"]);
  });

  it.each([
    ["unusable", "Too blurry."],
    ["wrong_plant", "This is a fern."],
  ] as const)("leaves the Care Plan and Recommendations untouched when the photo is %s", async (verdict, reason) => {
    const { service, checkIns, photoStore } = setupCheckIn({ assessment: { verdict, reason } });
    const result = await service.checkIn(checkInPothos);

    expect(result).toEqual({ kind: "rejected", verdict, reason });
    expect(checkIns).toEqual([]);
    expect(photoStore.has(photoPathname)).toBe(false);
    expect(photoStore.has(previousPathname)).toBe(true);
  });

  it("rejects a photo Pl@ntNet confidently identifies as another genus, before assessing", async () => {
    const fern: SpeciesCandidate = { ...pothos, scientificName: "Nephrolepis exaltata", commonNames: ["Boston fern"], confidence: 0.9 };
    const { service, calls, checkIns, photoStore, identifyCalls } = setupCheckIn({ identified: [fern] });
    const result = await service.checkIn(checkInPothos);

    expect(identifyCalls).toHaveLength(1);
    expect(result).toEqual({
      kind: "rejected",
      verdict: "wrong_plant",
      reason: "This looks like Boston fern (Nephrolepis exaltata), not Golden pothos. Retake the photo of this Plant.",
    });
    expect(calls).toEqual([]);
    expect(checkIns).toEqual([]);
    expect(photoStore.has(photoPathname)).toBe(false);
  });

  it("goes ahead when Pl@ntNet agrees at genus level or is unavailable", async () => {
    const sibling: SpeciesCandidate = { ...pothos, scientificName: "Epipremnum pinnatum", confidence: 0.83 };
    for (const identified of [[sibling], new Error("Pl@ntNet down")]) {
      const { service, checkIns } = setupCheckIn({ identified });
      expect((await service.checkIn(checkInPothos)).kind).toBe("accepted");
      expect(checkIns).toHaveLength(1);
    }
  });

  it("assesses without the previous Check-in when its photo can't be read", async () => {
    const { service, calls, checkIns } = setupCheckIn({ stored: [photoPathname] });
    await service.checkIn(checkInPothos);
    expect(calls[0].previous).toBeNull();
    expect(checkIns).toHaveLength(1);
  });

  it("is not found for an archived, unknown or someone else's Plant", async () => {
    const { service, calls } = setupCheckIn({ context: null });
    await expect(service.checkIn(checkInPothos)).rejects.toBeInstanceOf(PlantNotFoundError);
    expect(calls).toEqual([]);
  });

  it("fails before assessing when the photo is missing", async () => {
    const { service, calls, checkIns } = setupCheckIn({ stored: [previousPathname] });
    await expect(service.checkIn(checkInPothos)).rejects.toBeInstanceOf(CheckInPhotoNotFoundError);
    expect(calls).toEqual([]);
    expect(checkIns).toEqual([]);
  });
});
