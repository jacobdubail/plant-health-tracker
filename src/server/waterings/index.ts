import "server-only";
import { getOwnerSettings } from "../owner-settings";
import { drizzleWateringRepository } from "./drizzle-repository";
import { createWateringService, type WateringService } from "./watering-service";

/** `now` lets a caller share one clock between logging and the schedule it returns. */
export function wateringService(now?: () => Date): WateringService {
  return createWateringService({
    now,
    repository: drizzleWateringRepository,
    timeZoneOf: async (ownerId) => (await getOwnerSettings(ownerId)).timezone,
  });
}

export { FutureWateringError, PlantNotFoundError, WateringNotFoundError } from "./watering-service";
