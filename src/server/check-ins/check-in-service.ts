/**
 * Check-in Service: orchestrates a Check-in through the Health Assessor and saves it
 * only when the photo is accepted. Dependencies are injected so tests use fakes.
 */
import type { CarePlan, HealthIssue, HealthStatus } from "@/contracts/health";
import { describeGrowingConditions, type GrowingConditions } from "@/contracts/growing-conditions";
import { defaultCommonName, type SpeciesCandidate } from "@/contracts/species";
import { firstWatering, type FirstWatering, type LastWateredAnswer } from "@/domain/first-watering";
import { localDateIn } from "@/domain/local-date";
import { seasonOf, type HealthAssessor } from "../health/health-assessor";

export interface NewPlantRecord {
  ownerId: string;
  nickname: string;
  species: SpeciesCandidate;
  photoPathname: string;
  takenAt: Date;
  growingConditions: GrowingConditions | null;
  /** A seeded Watering, or the due date to use until the first one. */
  firstWatering: FirstWatering;
  assessment: { status: HealthStatus; summary: string; issues: HealthIssue[]; comparison: string | null; model: string };
  carePlan: CarePlan;
  recommendations: { title: string; detail: string }[];
}

export interface SavedNewPlant {
  plantId: string;
  checkInId: string;
  recommendations: { id: string; title: string; detail: string }[];
}

export interface CheckInRepository {
  /**
   * Saves the Plant, its first Check-in, Health Assessment, Care Plan revision,
   * Recommendations and any seeded Watering atomically.
   */
  createPlantWithFirstCheckIn(record: NewPlantRecord): Promise<SavedNewPlant>;
}

export interface CheckInPhotos {
  read(pathname: string): Promise<Blob | null>;
  remove(pathname: string): Promise<void>;
}

export interface CheckInServiceDeps {
  assessor: HealthAssessor;
  /** Recorded on each Health Assessment. */
  assessorModel: string;
  repository: CheckInRepository;
  photos: CheckInPhotos;
  now?: () => Date;
}

export interface AddPlantInput {
  ownerId: string;
  timeZone: string;
  wateringWeekdays: readonly number[];
  species: SpeciesCandidate;
  /** Blank or missing defaults to the Species' common name. */
  nickname?: string;
  photoPathname: string;
  /** Skippable; empty means none recorded. */
  growingConditions?: GrowingConditions;
  lastWatered: LastWateredAnswer;
}

export type CheckInRejection = { kind: "rejected"; verdict: "unusable" | "wrong_plant"; reason: string };

export type AddPlantResult =
  | CheckInRejection
  | {
      kind: "accepted";
      plantId: string;
      checkInId: string;
      nickname: string;
      takenAt: Date;
      assessment: { status: HealthStatus; summary: string; issues: HealthIssue[]; comparison: string | null };
      carePlan: CarePlan;
      recommendations: { id: string; title: string; detail: string }[];
    };

export class CheckInPhotoNotFoundError extends Error {
  constructor(readonly pathname: string) {
    super(`Check-in photo not found: ${pathname}`);
    this.name = "CheckInPhotoNotFoundError";
  }
}

export function createCheckInService({ assessor, assessorModel, repository, photos, now = () => new Date() }: CheckInServiceDeps) {
  return {
    /**
     * Adding a Plant is its first Check-in. The owner has just confirmed the Species from
     * this same photo, so the Pl@ntNet agreement check (for later Check-ins) is skipped;
     * the Assessor can still call the photo `wrong_plant`.
     */
    async addPlant(input: AddPlantInput): Promise<AddPlantResult> {
      const photo = await photos.read(input.photoPathname);
      if (!photo) throw new CheckInPhotoNotFoundError(input.photoPathname);

      const takenAt = now();
      const today = localDateIn(takenAt, input.timeZone);
      const conditions = describeGrowingConditions(input.growingConditions);
      // Save null, not an empty object, when every field was skipped.
      const growingConditions = conditions ? input.growingConditions! : null;
      const assessment = await assessor.assess({
        photo,
        species: { scientificName: input.species.scientificName, commonNames: input.species.commonNames },
        growingConditions: conditions,
        currentCarePlan: null,
        previous: null,
        openRecommendations: [],
        today,
        season: seasonOf(today),
      });

      if (assessment.verdict !== "ok") {
        // Nothing is saved for a rejected photo, including the upload itself.
        await photos.remove(input.photoPathname).catch(() => undefined);
        return { kind: "rejected", verdict: assessment.verdict, reason: assessment.reason };
      }
      // The Assessor guarantees a Care Plan when the Plant has none.
      const carePlan = assessment.carePlanRevision!;

      const nickname = input.nickname?.trim() || defaultCommonName(input.species);
      const view = {
        status: assessment.status,
        summary: assessment.summary,
        issues: assessment.issues,
        comparison: assessment.comparison,
      };
      const saved = await repository.createPlantWithFirstCheckIn({
        ownerId: input.ownerId,
        nickname,
        species: input.species,
        photoPathname: input.photoPathname,
        takenAt,
        growingConditions,
        firstWatering: firstWatering(input.lastWatered, today, input.wateringWeekdays),
        assessment: { ...view, model: assessorModel },
        carePlan,
        recommendations: dedupeByTitle(assessment.newRecommendations),
      });

      return {
        kind: "accepted",
        plantId: saved.plantId,
        checkInId: saved.checkInId,
        nickname,
        takenAt,
        assessment: view,
        carePlan,
        recommendations: saved.recommendations,
      };
    },
  };
}

export type CheckInService = ReturnType<typeof createCheckInService>;

function dedupeByTitle<T extends { title: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.title.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
