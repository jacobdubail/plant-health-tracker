import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db/client";
import { plants, species } from "../db/schema";
import { upsertSpecies } from "../species/upsert-species";
import type { PlantDetailsRepository } from "./plant-details-service";

const activeOwned = (ownerId: string, plantId: string) =>
  and(eq(plants.id, plantId), eq(plants.ownerId, ownerId), eq(plants.archived, false));

export const drizzlePlantDetailsRepository: PlantDetailsRepository = {
  async load(ownerId, plantId) {
    const [row] = await db
      .select({
        id: plants.id,
        nickname: plants.nickname,
        growingConditions: plants.growingConditions,
        scientificName: species.scientificName,
        commonNames: species.commonNames,
      })
      .from(plants)
      .innerJoin(species, eq(plants.speciesId, species.id))
      .where(activeOwned(ownerId, plantId));
    if (!row) return null;
    const { scientificName, commonNames, ...plant } = row;
    return { ...plant, species: { scientificName, commonNames } };
  },

  async update(ownerId, plantId, { nickname, species: candidate, growingConditions }) {
    // Saving a Species is idempotent, so an unmatched Plant afterwards leaves nothing to undo.
    const speciesId = candidate ? await upsertSpecies(candidate) : undefined;
    // SET expressions see the old row, so a reset reads the new Species when one is sent.
    const nicknameSpecies = speciesId ?? plants.speciesId;
    const updated = await db
      .update(plants)
      .set({
        nickname:
          nickname === null
            ? sql`(select coalesce(${species.commonNames}[1], ${species.scientificName}) from ${species} where ${species.id} = ${nicknameSpecies})`
            : nickname,
        speciesId,
        growingConditions,
      })
      .where(activeOwned(ownerId, plantId))
      .returning({ id: plants.id });
    return updated.length > 0;
  },
};
