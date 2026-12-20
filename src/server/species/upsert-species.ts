import "server-only";
import { sql } from "drizzle-orm";
import type { SpeciesCandidate } from "@/contracts/species";
import { db } from "../db/client";
import { species } from "../db/schema";

/**
 * Saves a Species by scientific name and returns its id. A name-search result often has
 * no common names or ids, so empty values never overwrite ones already stored.
 */
export async function upsertSpecies(candidate: SpeciesCandidate): Promise<string> {
  const [saved] = await db
    .insert(species)
    .values({
      scientificName: candidate.scientificName,
      authorship: candidate.authorship,
      commonNames: candidate.commonNames,
      gbifId: candidate.gbifId,
      powoId: candidate.powoId,
    })
    .onConflictDoUpdate({
      target: species.scientificName,
      set: {
        commonNames: sql`coalesce(nullif(excluded.common_names, '{}'), ${species.commonNames})`,
        gbifId: sql`coalesce(excluded.gbif_id, ${species.gbifId})`,
        powoId: sql`coalesce(excluded.powo_id, ${species.powoId})`,
      },
    })
    .returning({ id: species.id });
  return saved.id;
}
