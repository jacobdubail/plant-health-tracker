/**
 * Check-in Service: orchestrates a Check-in through the Health Assessor and saves it
 * only when the photo is accepted. Dependencies are injected so tests use fakes.
 */
import type { CarePlan, HealthIssue, HealthStatus } from "@/contracts/health";
import { describeGrowingConditions, type GrowingConditions } from "@/contracts/growing-conditions";
import { defaultCommonName, type SpeciesCandidate } from "@/contracts/species";
import { firstWatering, type FirstWatering, type LastWateredAnswer } from "@/domain/first-watering";
import { localDateIn } from "@/domain/local-date";
import { disagreementReason, speciesDisagreement } from "@/domain/species-agreement";
import {
  seasonOf,
  type AssessedSpecies,
  type HealthAssessor,
  type OpenRecommendation,
  type PreviousCheckIn,
} from "../health/health-assessor";
import type { FocalPoint } from "@/lib/focal-point";
import type { PhotoVariantFormat } from "@/lib/photo-variants";
import { PlantNotFoundError } from "../waterings/watering-service";

export interface NewPlantRecord {
  ownerId: string;
  nickname: string;
  species: SpeciesCandidate;
  photoPathname: string;
  /** Format of the photo's resized copies; null when it has none. */
  photoVariants: PhotoVariantFormat | null;
  /** Where the Plant sits in the photo; null means centered. */
  photoFocus: FocalPoint | null;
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

type AssessmentRecord = NewPlantRecord["assessment"];

/** What a later Check-in is judged against. */
export interface CheckInContext {
  species: AssessedSpecies;
  growingConditions: GrowingConditions | null;
  currentCarePlan: CarePlan | null;
  previous: {
    photoPathname: string;
    takenAt: Date;
    status: HealthStatus;
    summary: string;
    issues: HealthIssue[];
  } | null;
  openRecommendations: OpenRecommendation[];
}

export interface NewCheckInRecord {
  plantId: string;
  photoPathname: string;
  photoVariants: PhotoVariantFormat | null;
  photoFocus: FocalPoint | null;
  takenAt: Date;
  assessment: AssessmentRecord;
  /** Appended to the Care Plan history; null keeps the current plan. */
  carePlanRevision: CarePlan | null;
  recommendations: { title: string; detail: string }[];
  /** Appended to each open Recommendation's notes, stamped with this Check-in and `takenAt`. */
  recommendationNotes: { recommendationId: string; note: string }[];
  /** Open Recommendations to flag "looks resolved". They stay open until the owner acts. */
  looksResolved: string[];
}

export interface SavedCheckIn {
  checkInId: string;
  recommendations: { id: string; title: string; detail: string }[];
}

export interface CheckInRepository {
  /**
   * Saves the Plant, its first Check-in, Health Assessment, Care Plan revision,
   * Recommendations and any seeded Watering atomically.
   */
  createPlantWithFirstCheckIn(record: NewPlantRecord): Promise<SavedNewPlant>;
  /** Null unless the Plant is the owner's and active. */
  loadCheckInContext(ownerId: string, plantId: string): Promise<CheckInContext | null>;
  /**
   * Saves the Check-in, its Health Assessment, any Care Plan revision, new Recommendations,
   * notes on open ones and "looks resolved" flags atomically. Never closes a Recommendation.
   */
  saveCheckIn(record: NewCheckInRecord): Promise<SavedCheckIn>;
}

/** Pl@ntNet identification, used to catch a photo of the wrong Plant (ADR 0002). */
export interface SpeciesCheck {
  identify(photo: Blob): Promise<SpeciesCandidate[]>;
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
  speciesCheck: SpeciesCheck;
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
  /** Format of resized copies already confirmed in storage. */
  photoVariants?: PhotoVariantFormat | null;
  /** Skippable; empty means none recorded. */
  growingConditions?: GrowingConditions;
  lastWatered: LastWateredAnswer;
}

export interface CheckInInput {
  ownerId: string;
  plantId: string;
  photoPathname: string;
  photoVariants?: PhotoVariantFormat | null;
  timeZone: string;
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

type AssessmentView = { status: HealthStatus; summary: string; issues: HealthIssue[]; comparison: string | null };

export type CheckInResult =
  | CheckInRejection
  | {
      kind: "accepted";
      checkInId: string;
      takenAt: Date;
      assessment: AssessmentView;
      carePlanRevision: CarePlan | null;
      recommendations: { id: string; title: string; detail: string }[];
    };

export class CheckInPhotoNotFoundError extends Error {
  constructor(readonly pathname: string) {
    super(`Check-in photo not found: ${pathname}`);
    this.name = "CheckInPhotoNotFoundError";
  }
}

export function createCheckInService({
  assessor,
  assessorModel,
  repository,
  photos,
  speciesCheck,
  now = () => new Date(),
}: CheckInServiceDeps) {
  async function reject(pathname: string, verdict: CheckInRejection["verdict"], reason: string): Promise<CheckInRejection> {
    // Nothing is saved for a rejected photo, including the upload itself.
    await photos.remove(pathname).catch(() => undefined);
    return { kind: "rejected", verdict, reason };
  }

  /** A failed read degrades to no comparison rather than failing the Check-in. */
  async function previousCheckIn(context: CheckInContext, timeZone: string): Promise<PreviousCheckIn | null> {
    const previous = context.previous;
    if (!previous) return null;
    const photo = await photos.read(previous.photoPathname).catch(() => null);
    if (!photo) return null;
    return {
      takenOn: localDateIn(previous.takenAt, timeZone),
      photo,
      status: previous.status,
      summary: previous.summary,
      issues: previous.issues,
    };
  }

  /** Pl@ntNet being down never blocks a Check-in; the Assessor still judges wrong_plant. */
  async function identify(photo: Blob): Promise<SpeciesCandidate[]> {
    try {
      return await speciesCheck.identify(photo);
    } catch (error) {
      console.warn("Species agreement check skipped", error);
      return [];
    }
  }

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

      if (assessment.verdict !== "ok") return reject(input.photoPathname, assessment.verdict, assessment.reason);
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
        photoVariants: input.photoVariants ?? null,
        photoFocus: assessment.focus,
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

    /**
     * A later Check-in from the Plant page. It is judged against the previous Check-in,
     * and a Care Plan revision in its Assessment takes effect as soon as it is saved.
     * The Assessment maintains the open Recommendations rather than growing the list: it
     * can't repeat one, it can add a note to one, and it can flag one "looks resolved".
     * The flag is sticky; only the owner closes a Recommendation (done or dismiss).
     */
    async checkIn(input: CheckInInput): Promise<CheckInResult> {
      const [context, photo] = await Promise.all([
        repository.loadCheckInContext(input.ownerId, input.plantId),
        photos.read(input.photoPathname),
      ]);
      if (!context) throw new PlantNotFoundError([input.plantId]);
      if (!photo) throw new CheckInPhotoNotFoundError(input.photoPathname);

      const takenAt = now();
      const today = localDateIn(takenAt, input.timeZone);
      const [candidates, previous] = await Promise.all([identify(photo), previousCheckIn(context, input.timeZone)]);

      const identified = speciesDisagreement(candidates, context.species);
      if (identified) return reject(input.photoPathname, "wrong_plant", disagreementReason(identified, context.species));

      const assessment = await assessor.assess({
        photo,
        species: context.species,
        growingConditions: describeGrowingConditions(context.growingConditions),
        currentCarePlan: context.currentCarePlan,
        previous,
        openRecommendations: context.openRecommendations,
        today,
        season: seasonOf(today),
      });
      if (assessment.verdict !== "ok") return reject(input.photoPathname, assessment.verdict, assessment.reason);

      const view: AssessmentView = {
        status: assessment.status,
        summary: assessment.summary,
        issues: assessment.issues,
        comparison: assessment.comparison,
      };
      const openTitles = context.openRecommendations.map((r) => r.title);
      // The Assessor adapter already filters to open ids; this keeps the service honest on its own.
      const openIds = new Set(context.openRecommendations.map((r) => r.id));
      const saved = await repository.saveCheckIn({
        plantId: input.plantId,
        photoPathname: input.photoPathname,
        photoVariants: input.photoVariants ?? null,
        photoFocus: assessment.focus,
        takenAt,
        assessment: { ...view, model: assessorModel },
        carePlanRevision: assessment.carePlanRevision,
        recommendations: dedupeByTitle(assessment.newRecommendations, openTitles),
        recommendationNotes: assessment.recommendationNotes
          .map((n) => ({ recommendationId: n.recommendationId, note: n.note.trim() }))
          .filter((n) => n.note && openIds.has(n.recommendationId)),
        looksResolved: [...new Set(assessment.looksResolved)].filter((id) => openIds.has(id)),
      });

      return {
        kind: "accepted",
        checkInId: saved.checkInId,
        takenAt,
        assessment: view,
        carePlanRevision: assessment.carePlanRevision,
        recommendations: saved.recommendations,
      };
    },
  };
}

export type CheckInService = ReturnType<typeof createCheckInService>;

const titleKey = (title: string) => title.trim().toLowerCase();

/** Drops repeats within `items` and any whose title matches one in `existing`. */
function dedupeByTitle<T extends { title: string }>(items: T[], existing: readonly string[] = []): T[] {
  const seen = new Set(existing.map(titleKey));
  return items.filter((item) => {
    const key = titleKey(item.title);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
