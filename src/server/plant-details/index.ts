import "server-only";
import { drizzlePlantDetailsRepository } from "./drizzle-repository";
import { createPlantDetailsService, type PlantDetailsService } from "./plant-details-service";

export function plantDetailsService(): PlantDetailsService {
  return createPlantDetailsService({ repository: drizzlePlantDetailsRepository });
}
