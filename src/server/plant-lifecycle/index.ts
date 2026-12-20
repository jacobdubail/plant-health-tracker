import "server-only";
import { deletePhotos } from "../photos";
import { drizzlePlantLifecycleRepository } from "./drizzle-repository";
import { createPlantLifecycleService, type PlantLifecycleService } from "./plant-lifecycle-service";

export function plantLifecycleService(): PlantLifecycleService {
  return createPlantLifecycleService({ repository: drizzlePlantLifecycleRepository, deletePhotos });
}

export { DeleteNotConfirmedError, PlantNotArchivedError } from "./plant-lifecycle-service";
