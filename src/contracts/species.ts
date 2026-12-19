import { z } from "zod";

export const speciesCandidateSchema = z.object({
  scientificName: z.string().min(1),
  authorship: z.string(),
  commonNames: z.array(z.string()),
  /** 0–1 identification score; null for name-search results. */
  confidence: z.number().min(0).max(1).nullable(),
  gbifId: z.string().nullable(),
  powoId: z.string().nullable(),
});
export type SpeciesCandidate = z.infer<typeof speciesCandidateSchema>;

export const identifySpeciesRequestSchema = z.object({ photoPathname: z.string().min(1) });
export type IdentifySpeciesRequest = z.infer<typeof identifySpeciesRequestSchema>;

export const speciesCandidatesResponseSchema = z.object({ candidates: z.array(speciesCandidateSchema) });
export type SpeciesCandidatesResponse = z.infer<typeof speciesCandidatesResponseSchema>;

/** The name a Plant's nickname defaults to. */
export function defaultCommonName(species: Pick<SpeciesCandidate, "commonNames" | "scientificName">): string {
  return species.commonNames[0] ?? species.scientificName;
}
