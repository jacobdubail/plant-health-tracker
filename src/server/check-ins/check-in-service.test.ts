import { describe, expect, it } from "vitest";
import type { SpeciesCandidate } from "@/contracts/species";
import type { AssessmentInput, HealthAssessment, HealthAssessor } from "../health/health-assessor";
import {
  type AddPlantInput,
  CheckInPhotoNotFoundError,
  createCheckInService,
  type CheckInPhotos,
  type CheckInRepository,
  type NewPlantRecord,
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

function fakeRepository() {
  const saved: NewPlantRecord[] = [];
  const repository: CheckInRepository = {
    async createPlantWithFirstCheckIn(record) {
      saved.push(record);
      return {
        plantId: "plant-1",
        checkInId: "check-in-1",
        recommendations: record.recommendations.map((r, i) => ({ id: `rec-${i}`, ...r })),
      };
    },
  };
  return { repository, saved };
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
  const service = createCheckInService({ assessor, assessorModel: "test-model", repository, photos, now });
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
      now,
    });
    await expect(service.addPlant(addPothos)).rejects.toThrow("gateway down");
    expect(saved).toEqual([]);
    // The photo survives so the owner can retry without re-uploading.
    expect(stored.has(photoPathname)).toBe(true);
  });
});
