import "server-only";
import { createCareService, type CareService } from "./care-service";
import { drizzleCareRepository } from "./drizzle-repository";

export function careService(): CareService {
  return createCareService({ repository: drizzleCareRepository });
}

export { EmptyCareNoteError, RecommendationNotFoundError } from "./care-service";
