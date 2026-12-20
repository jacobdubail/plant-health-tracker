import "server-only";
import { getOwnerSettings } from "../owner-settings";
import { drizzleWateringRepository } from "./drizzle-repository";
import { createWateringService, type WateringService } from "./watering-service";

export function wateringService(): WateringService {
  return createWateringService({
    repository: drizzleWateringRepository,
    timeZoneOf: async (ownerId) => (await getOwnerSettings(ownerId)).timezone,
  });
}

export { FutureWateringError, PlantNotFoundError, WateringNotFoundError } from "./watering-service";
