import "server-only";
import { signPhotoLinks } from "../photos";
import { createCheckInHistoryService, type CheckInHistoryService } from "./check-in-history-service";
import { drizzleCheckInHistoryRepository } from "./drizzle-repository";

export function checkInHistoryService(): CheckInHistoryService {
  return createCheckInHistoryService({ repository: drizzleCheckInHistoryRepository, signPhotoLinks });
}

export { CheckInNotFoundError } from "./check-in-history-service";
