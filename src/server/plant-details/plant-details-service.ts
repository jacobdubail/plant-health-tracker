/**
 * Plant Details: the nickname, Species and Growing Conditions the owner edits to fix a
 * mistake or record a move. The next Health Assessment reads them from the Plant, so
 * nothing else needs to change. Dependencies are injected so tests use fakes.
 */
import { describeGrowingConditions, type GrowingConditions } from "@/contracts/growing-conditions";
import type { UpdatePlantRequest } from "@/contracts/plants";
import type { SpeciesCandidate } from "@/contracts/species";
import { PlantNotFoundError } from "../waterings/watering-service";

export interface PlantDetailsRecord {
  id: string;
  nickname: string;
  species: { scientificName: string; commonNames: string[] };
  growingConditions: GrowingConditions | null;
}

/** Fields left undefined are not changed. */
export interface PlantChanges {
  /** Null resets it to the stored Species' common name, which a name-search result may lack. */
  nickname?: string | null;
  species?: SpeciesCandidate;
  growingConditions?: GrowingConditions | null;
}

export interface PlantDetailsRepository {
  /** Null unless the Plant is the owner's and active. */
  load(ownerId: string, plantId: string): Promise<PlantDetailsRecord | null>;
  /** Writes only to the owner's active Plant; false when nothing matched. */
  update(ownerId: string, plantId: string, changes: PlantChanges): Promise<boolean>;
}

export function createPlantDetailsService({ repository }: { repository: PlantDetailsRepository }) {
  async function details(ownerId: string, plantId: string): Promise<PlantDetailsRecord> {
    const plant = await repository.load(ownerId, plantId.toLowerCase());
    if (!plant) throw new PlantNotFoundError([plantId]);
    return plant;
  }

  return {
    details,

    async update(ownerId: string, plantId: string, request: UpdatePlantRequest): Promise<PlantDetailsRecord> {
      const id = plantId.toLowerCase();
      await details(ownerId, id);
      const changes: PlantChanges = {};

      if (request.species) changes.species = request.species;
      if (request.nickname !== undefined) {
        changes.nickname = request.nickname.trim() || null;
      }
      if (request.growingConditions !== undefined) {
        // Same rule as adding a Plant: nothing recorded is stored as null, not `{}`.
        changes.growingConditions = describeGrowingConditions(request.growingConditions) ? request.growingConditions : null;
      }

      if (!(await repository.update(ownerId, id, changes))) throw new PlantNotFoundError([plantId]);
      return details(ownerId, id);
    },
  };
}

export type PlantDetailsService = ReturnType<typeof createPlantDetailsService>;
