/**
 * Care Service: the owner acting on Recommendations (mark done, dismiss) and writing
 * Care Notes. Dependencies are injected so tests use fakes.
 */
import { PlantNotFoundError } from "../waterings/watering-service";

/** A note a Health Assessment added to an open Recommendation. */
export interface AssessorNoteRecord {
  checkInId: string;
  note: string;
  at: Date;
}

export interface OpenRecommendationRecord {
  id: string;
  title: string;
  detail: string;
  createdAt: Date;
  /** Set by a Health Assessment; sticky until the owner marks it done or dismisses it. */
  looksResolved: boolean;
  /** Oldest first. */
  notes: AssessorNoteRecord[];
}

export interface CareNoteRecord {
  id: string;
  body: string;
  createdAt: Date;
  /** The Recommendation it was written for when marking it done. */
  recommendation: { id: string; title: string } | null;
}

export type ClosedStatus = "done" | "dismissed";

export interface CloseRecommendation {
  ownerId: string;
  plantId: string;
  recommendationId: string;
  status: ClosedStatus;
  closedAt: Date;
  /** Saved in the same statement, linked to the Recommendation, only if it closes. */
  note: { id: string; body: string } | null;
}

export interface CareRepository {
  isActivePlant(ownerId: string, plantId: string): Promise<boolean>;
  /** True for any of the owner's Plants, archived or not: history stays viewable. */
  ownsPlant(ownerId: string, plantId: string): Promise<boolean>;
  /** Oldest first. */
  listOpenRecommendations(plantId: string): Promise<OpenRecommendationRecord[]>;
  /**
   * Closes the Recommendation only if it is open, on that Plant, and the Plant is the
   * owner's and active. Null when nothing was closed (and no note saved).
   */
  closeRecommendation(close: CloseRecommendation): Promise<{ id: string; title: string } | null>;
  insertCareNote(note: { id: string; plantId: string; body: string; createdAt: Date }): Promise<void>;
  /** Newest first. */
  listCareNotes(plantId: string): Promise<CareNoteRecord[]>;
  /** Across the owner's active Plants. */
  countOpenRecommendations(ownerId: string): Promise<number>;
}

export interface CareServiceDeps {
  repository: CareRepository;
  now?: () => Date;
  newId?: () => string;
}

export class RecommendationNotFoundError extends Error {
  constructor(readonly recommendationId: string) {
    super(`Open Recommendation not found: ${recommendationId}`);
    this.name = "RecommendationNotFoundError";
  }
}

export class EmptyCareNoteError extends RangeError {
  constructor() {
    super("A Care Note needs some text");
    this.name = "EmptyCareNoteError";
  }
}

export interface ClosedRecommendation {
  recommendation: { id: string; title: string; status: ClosedStatus; closedAt: Date };
  careNote: CareNoteRecord | null;
}

export function createCareService({ repository, now = () => new Date(), newId = () => crypto.randomUUID() }: CareServiceDeps) {
  async function requireActive(ownerId: string, plantId: string) {
    if (!(await repository.isActivePlant(ownerId, plantId))) throw new PlantNotFoundError([plantId]);
  }

  async function requireOwned(ownerId: string, plantId: string) {
    if (!(await repository.ownsPlant(ownerId, plantId))) throw new PlantNotFoundError([plantId]);
  }

  async function close(
    ownerId: string,
    plantId: string,
    recommendationId: string,
    status: ClosedStatus,
    noteBody?: string,
  ): Promise<ClosedRecommendation> {
    const closedAt = now();
    const body = noteBody?.trim();
    const note = body ? { id: newId(), body } : null;
    const closed = await repository.closeRecommendation({
      ownerId,
      plantId: plantId.toLowerCase(),
      recommendationId: recommendationId.toLowerCase(),
      status,
      closedAt,
      note,
    });
    if (!closed) throw new RecommendationNotFoundError(recommendationId);
    return {
      recommendation: { ...closed, status, closedAt },
      careNote: note && { ...note, createdAt: closedAt, recommendation: closed },
    };
  }

  return {
    /** An Archived Plant's are listed too, read-only: closing one 404s. */
    async openRecommendations(ownerId: string, plantId: string): Promise<OpenRecommendationRecord[]> {
      const id = plantId.toLowerCase();
      await requireOwned(ownerId, id);
      return repository.listOpenRecommendations(id);
    },

    /** Marks an open Recommendation done; a non-blank note becomes a Care Note linked to it. */
    complete(ownerId: string, plantId: string, recommendationId: string, note?: string): Promise<ClosedRecommendation> {
      return close(ownerId, plantId, recommendationId, "done", note);
    },

    dismiss(ownerId: string, plantId: string, recommendationId: string): Promise<ClosedRecommendation> {
      return close(ownerId, plantId, recommendationId, "dismissed");
    },

    async addCareNote(ownerId: string, plantId: string, body: string): Promise<CareNoteRecord> {
      const text = body.trim();
      if (!text) throw new EmptyCareNoteError();
      const id = plantId.toLowerCase();
      await requireActive(ownerId, id);
      const note = { id: newId(), plantId: id, body: text, createdAt: now() };
      await repository.insertCareNote(note);
      return { id: note.id, body: text, createdAt: note.createdAt, recommendation: null };
    },

    async careNotes(ownerId: string, plantId: string): Promise<CareNoteRecord[]> {
      const id = plantId.toLowerCase();
      await requireOwned(ownerId, id);
      return repository.listCareNotes(id);
    },

    openRecommendationCount(ownerId: string): Promise<number> {
      return repository.countOpenRecommendations(ownerId);
    },
  };
}

export type CareService = ReturnType<typeof createCareService>;
