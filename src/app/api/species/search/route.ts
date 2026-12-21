import type { SpeciesCandidatesResponse } from "@/contracts/species";
import { requireOwner } from "@/server/auth/owner";
import { searchSpecies } from "@/server/species";

export async function GET(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const query = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const body: SpeciesCandidatesResponse = { candidates: await searchSpecies(query) };
    return Response.json(body);
  } catch (error) {
    // The cache boundary turns SpeciesIdentifierError into a plain Error, so any failure maps here.
    console.error("Species search failed", error);
    return Response.json({ error: "search-unavailable" }, { status: 502 });
  }
}
