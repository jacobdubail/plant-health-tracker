import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { OWNER_DATA_LIFE, ownerTag, plantTag } from "../cache";
import { getOwnerSettings } from "../owner-settings";
import { drizzleWateringRepository as repo } from "./drizzle-repository";
import { createWateringService, type WateringRepository, type WateringService } from "./watering-service";

/** `now` lets a caller share one clock between logging and the schedule it returns. */
export function wateringService(now?: () => Date): WateringService {
  return create(repo, now);
}

/**
 * The same service over cached reads, for rendering pages. Writes go through
 * `wateringService()` so their checks always read the database.
 */
export function cachedWateringService(): WateringService {
  return create({ ...repo, ownsPlant, listWaterings });
}

function create(repository: WateringRepository, now?: () => Date): WateringService {
  return createWateringService({
    now,
    repository,
    timeZoneOf: async (ownerId) => (await getOwnerSettings(ownerId)).timezone,
  });
}

async function ownsPlant(ownerId: string, plantId: string) {
  "use cache: remote";
  cacheTag(ownerTag(ownerId), plantTag(plantId));
  cacheLife(OWNER_DATA_LIFE);
  return repo.ownsPlant(ownerId, plantId);
}

async function listWaterings(plantId: string) {
  "use cache: remote";
  cacheTag(plantTag(plantId));
  cacheLife(OWNER_DATA_LIFE);
  return repo.listWaterings(plantId);
}

export { FutureWateringError, PlantNotFoundError, WateringNotFoundError } from "./watering-service";
