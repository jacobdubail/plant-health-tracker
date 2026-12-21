import type { CarePlan, HealthIssue, HealthStatus } from "@/contracts/health";
import type { LocalDate } from "@/domain/local-date";
import type { FocalPoint } from "@/lib/focal-point";

export type Season = "winter" | "spring" | "summer" | "autumn";

export interface AssessedSpecies {
  scientificName: string;
  commonNames: string[];
}

export interface OpenRecommendation {
  id: string;
  title: string;
  detail: string;
}

export interface PreviousCheckIn {
  takenOn: LocalDate;
  photo: Blob;
  status: HealthStatus;
  summary: string;
  issues: HealthIssue[];
}

export interface AssessmentInput {
  photo: Blob;
  /** The owner's confirmed Species; authoritative (ADR 0002). */
  species: AssessedSpecies;
  /** Free-form facts such as light level and pot; null until the owner records them. */
  growingConditions: Record<string, string> | null;
  /** The current Care Plan, or null for a Plant that has none yet. */
  currentCarePlan: CarePlan | null;
  previous: PreviousCheckIn | null;
  openRecommendations: OpenRecommendation[];
  today: LocalDate;
  season: Season;
}

export type HealthAssessment =
  | { verdict: "unusable"; reason: string }
  | { verdict: "wrong_plant"; reason: string }
  | {
      verdict: "ok";
      status: HealthStatus;
      /** Where the Plant sits in the photo; null means crop centered. */
      focus: FocalPoint | null;
      summary: string;
      issues: HealthIssue[];
      comparison: string | null;
      /** Present when the Care Plan should change; always present when there was none. */
      carePlanRevision: CarePlan | null;
      newRecommendations: { title: string; detail: string }[];
      recommendationNotes: { recommendationId: string; note: string }[];
      looksResolved: string[];
    };

/** Judges a Check-in photo. Provider details stay inside adapters. */
export interface HealthAssessor {
  assess(input: AssessmentInput): Promise<HealthAssessment>;
}

export class HealthAssessorError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "HealthAssessorError";
  }
}

/** Northern-hemisphere meteorological season for a calendar date. */
export function seasonOf(date: LocalDate): Season {
  const month = Number(date.slice(5, 7));
  if (month === 12 || month <= 2) return "winter";
  if (month <= 5) return "spring";
  if (month <= 8) return "summer";
  return "autumn";
}
