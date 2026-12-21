import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { OWNER_DATA_LIFE, ownerTag, plantTag } from "../cache";
import { createCareService, type CareService } from "./care-service";
import { drizzleCareRepository as repo } from "./drizzle-repository";

export function careService(): CareService {
  return createCareService({ repository: repo });
}

/**
 * The same service over cached reads, for rendering pages. Writes go through
 * `careService()` so their ownership checks always read the database.
 */
export function cachedCareService(): CareService {
  return createCareService({
    repository: { ...repo, ownsPlant, listOpenRecommendations, listCareNotes, countOpenRecommendations },
  });
}

async function ownsPlant(ownerId: string, plantId: string) {
  "use cache: remote";
  cacheTag(ownerTag(ownerId), plantTag(plantId));
  cacheLife(OWNER_DATA_LIFE);
  return repo.ownsPlant(ownerId, plantId);
}

async function listOpenRecommendations(plantId: string) {
  "use cache: remote";
  cacheTag(plantTag(plantId));
  cacheLife(OWNER_DATA_LIFE);
  return repo.listOpenRecommendations(plantId);
}

async function listCareNotes(plantId: string) {
  "use cache: remote";
  cacheTag(plantTag(plantId));
  cacheLife(OWNER_DATA_LIFE);
  return repo.listCareNotes(plantId);
}

async function countOpenRecommendations(ownerId: string) {
  "use cache: remote";
  cacheTag(ownerTag(ownerId));
  cacheLife(OWNER_DATA_LIFE);
  return repo.countOpenRecommendations(ownerId);
}

export { EmptyCareNoteError, RecommendationNotFoundError } from "./care-service";
