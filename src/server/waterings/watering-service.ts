/**
 * Watering Service: logs Waterings (one Plant or many), lists a Plant's Watering
 * history, and undoes a Watering. Dependencies are injected so tests use fakes.
 *
 * Undo needs no schedule work: the next due date counts from the latest remaining
 * Watering, so deleting one recomputes on the next read.
 */
import { localDateIn, type LocalDate } from "@/domain/local-date";

export interface WateringRecord {
  id: string;
  plantId: string;
  wateredOn: LocalDate;
  createdAt: Date;
}

export interface WateringRepository {
  /** The subset of `plantIds` that are the owner's active (not archived) Plants. */
  findActivePlantIds(ownerId: string, plantIds: string[]): Promise<string[]>;
  /** True for any of the owner's Plants, archived or not: history stays viewable. */
  ownsPlant(ownerId: string, plantId: string): Promise<boolean>;
  /** One Watering per Plant on `wateredOn`; a day already logged is kept, not duplicated. Returns all of them. */
  insertWaterings(plantIds: string[], wateredOn: LocalDate): Promise<WateringRecord[]>;
  /** Newest first. */
  listWaterings(plantId: string): Promise<WateringRecord[]>;
  /** Deletes the Watering only if it is on that Plant and the Plant is the owner's and active. */
  deleteWatering(ownerId: string, plantId: string, wateringId: string): Promise<boolean>;
}

export interface WateringServiceDeps {
  repository: WateringRepository;
  /** The owner's timezone, which defines "today". */
  timeZoneOf: (ownerId: string) => Promise<string>;
  now?: () => Date;
}

export class PlantNotFoundError extends Error {
  constructor(readonly plantIds: string[]) {
    super(`Plant not found: ${plantIds.join(", ")}`);
    this.name = "PlantNotFoundError";
  }
}

export class WateringNotFoundError extends Error {
  constructor(readonly wateringId: string) {
    super(`Watering not found: ${wateringId}`);
    this.name = "WateringNotFoundError";
  }
}

export class FutureWateringError extends RangeError {
  constructor() {
    super("A Watering can't be in the future");
    this.name = "FutureWateringError";
  }
}

export function createWateringService({ repository, timeZoneOf, now = () => new Date() }: WateringServiceDeps) {
  async function requireActive(ownerId: string, plantIds: string[]) {
    const found = new Set(await repository.findActivePlantIds(ownerId, plantIds));
    const missing = plantIds.filter((id) => !found.has(id));
    if (missing.length > 0) throw new PlantNotFoundError(missing);
  }

  return {
    /**
     * Logs a Watering for every Plant on `wateredOn` (default: today in the owner's
     * timezone). All or nothing: any unknown or archived Plant rejects the whole call.
     */
    async logWaterings(ownerId: string, plantIds: string[], wateredOn?: LocalDate): Promise<WateringRecord[]> {
      // Postgres returns UUIDs lowercase; normalize so "found" comparisons match.
      const ids = [...new Set(plantIds.map((id) => id.toLowerCase()))];
      if (ids.length === 0) return [];
      const today = localDateIn(now(), await timeZoneOf(ownerId));
      const day = wateredOn ?? today;
      if (day > today) throw new FutureWateringError();
      await requireActive(ownerId, ids);
      return repository.insertWaterings(ids, day);
    },

    /** A Plant's Watering history, newest first; an Archived Plant's too. */
    async history(ownerId: string, plantId: string): Promise<WateringRecord[]> {
      const id = plantId.toLowerCase();
      if (!(await repository.ownsPlant(ownerId, id))) throw new PlantNotFoundError([plantId]);
      return repository.listWaterings(id);
    },

    /** Removes a Watering; the Plant's next due date then counts from the prior one. */
    async undo(ownerId: string, plantId: string, wateringId: string): Promise<void> {
      if (!(await repository.deleteWatering(ownerId, plantId, wateringId))) {
        throw new WateringNotFoundError(wateringId);
      }
    },
  };
}

export type WateringService = ReturnType<typeof createWateringService>;
