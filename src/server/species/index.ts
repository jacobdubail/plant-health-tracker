import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { SpeciesCandidate } from "@/contracts/species";
import { createPlantNetIdentifier } from "./plantnet";
import type { SpeciesIdentifier } from "./species-identifier";

let identifier: SpeciesIdentifier | undefined;

export function speciesIdentifier(): SpeciesIdentifier {
  const apiKey = process.env.PLANTNET_API_KEY;
  if (!apiKey) throw new Error("PLANTNET_API_KEY is not set");
  identifier ??= createPlantNetIdentifier({ apiKey });
  return identifier;
}

/**
 * Species search by name prefix, shared across instances for a week: Species names don't
 * change and Pl@ntNet has a daily quota. A failed lookup throws and is not cached; the
 * error arrives as a plain `Error` (custom classes don't survive the cache boundary).
 */
export async function searchSpecies(query: string): Promise<SpeciesCandidate[]> {
  const prefix = query.trim().toLowerCase();
  if (prefix.length < 2) return [];
  return cachedSearch(prefix);
}

async function cachedSearch(prefix: string): Promise<SpeciesCandidate[]> {
  "use cache: remote";
  cacheTag("species-search");
  cacheLife("weeks");
  return speciesIdentifier().search(prefix);
}
