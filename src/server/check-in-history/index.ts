import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { OWNER_DATA_LIFE, ownerTag, plantTag } from "../cache";
import { signPhotos } from "../photos";
import { createCheckInHistoryService, type CheckInHistoryRepository, type CheckInHistoryService } from "./check-in-history-service";
import { drizzleCheckInHistoryRepository as repo } from "./drizzle-repository";

/** Read-only, so every read is cached. Photo links are signed per request, outside the cache. */
export function checkInHistoryService(): CheckInHistoryService {
  // Built per call: "use cache" functions compile to non-hoisted bindings, so a
  // module-level object listing them would capture undefined.
  const repository: CheckInHistoryRepository = { isOwnedPlant, listCheckIns, findCheckIn };
  return createCheckInHistoryService({ repository, signPhotos });
}

async function isOwnedPlant(ownerId: string, plantId: string) {
  "use cache: remote";
  cacheTag(ownerTag(ownerId), plantTag(plantId));
  cacheLife(OWNER_DATA_LIFE);
  return repo.isOwnedPlant(ownerId, plantId);
}

async function listCheckIns(plantId: string) {
  "use cache: remote";
  cacheTag(plantTag(plantId));
  cacheLife(OWNER_DATA_LIFE);
  return repo.listCheckIns(plantId);
}

async function findCheckIn(ownerId: string, plantId: string, checkInId: string) {
  "use cache: remote";
  cacheTag(ownerTag(ownerId), plantTag(plantId));
  cacheLife(OWNER_DATA_LIFE);
  return repo.findCheckIn(ownerId, plantId, checkInId);
}

export { CheckInNotFoundError } from "./check-in-history-service";
