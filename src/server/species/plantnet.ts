import { z } from "zod";
import type { SpeciesCandidate } from "@/contracts/species";
import { SpeciesIdentifierError, type SpeciesIdentifier } from "./species-identifier";

const BASE_URL = "https://my-api.plantnet.org/v2";
const MAX_IDENTIFY_RESULTS = 5;
const MAX_SEARCH_RESULTS = 10;

const identifyResponse = z.object({
  results: z.array(
    z.object({
      score: z.number(),
      species: z.object({
        scientificNameWithoutAuthor: z.string(),
        scientificNameAuthorship: z.string().nullish(),
        commonNames: z.array(z.string()).nullish(),
      }),
      gbif: z.object({ id: z.coerce.string() }).nullish(),
      powo: z.object({ id: z.coerce.string() }).nullish(),
    }),
  ),
});

const speciesResponse = z.array(
  z.object({
    scientificNameWithoutAuthor: z.string(),
    scientificNameAuthorship: z.string().nullish(),
    commonNames: z.array(z.string()).nullish(),
    gbifId: z.coerce.string().nullish(),
    powoId: z.coerce.string().nullish(),
  }),
);

export interface PlantNetOptions {
  apiKey: string;
  fetch?: typeof fetch;
}

export function createPlantNetIdentifier({ apiKey, fetch: fetchImpl = fetch }: PlantNetOptions): SpeciesIdentifier {
  async function call(path: string, params: Record<string, string>, init?: RequestInit): Promise<unknown | null> {
    const url = new URL(`${BASE_URL}${path}`);
    for (const [key, value] of Object.entries({ ...params, "api-key": apiKey, lang: "en" })) {
      url.searchParams.set(key, value);
    }
    const response = await fetchImpl(url, init);
    // Pl@ntNet answers 404 "Species not found" when nothing in the photo looks like a plant.
    if (response.status === 404) return null;
    if (!response.ok) throw new SpeciesIdentifierError(`Pl@ntNet request failed (${response.status})`, response.status);
    return response.json();
  }

  return {
    async identify(photo) {
      const form = new FormData();
      form.append("images", photo, "photo.jpg");
      form.append("organs", "auto");
      const body = await call("/identify/all", { "nb-results": String(MAX_IDENTIFY_RESULTS) }, { method: "POST", body: form });
      if (body === null) return [];
      return identifyResponse
        .parse(body)
        .results.map(
          (r): SpeciesCandidate => ({
            scientificName: r.species.scientificNameWithoutAuthor,
            authorship: r.species.scientificNameAuthorship ?? "",
            commonNames: r.species.commonNames ?? [],
            confidence: Math.min(1, Math.max(0, r.score)),
            gbifId: r.gbif?.id ?? null,
            powoId: r.powo?.id ?? null,
          }),
        )
        .sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
    },

    async search(query) {
      const prefix = query.trim();
      if (prefix.length < 2) return [];
      const body = await call("/species", { prefix, pageSize: String(MAX_SEARCH_RESULTS), page: "1" });
      if (body === null) return [];
      return speciesResponse.parse(body).map(
        (s): SpeciesCandidate => ({
          scientificName: s.scientificNameWithoutAuthor,
          authorship: s.scientificNameAuthorship ?? "",
          commonNames: s.commonNames ?? [],
          confidence: null,
          gbifId: s.gbifId ?? null,
          powoId: s.powoId ?? null,
        }),
      );
    },
  };
}
