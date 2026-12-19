import type { SpeciesCandidatesResponse } from "@/contracts/species";
import { requireOwner } from "@/server/auth/owner";
import { speciesIdentifier } from "@/server/species";
import { SpeciesIdentifierError } from "@/server/species/species-identifier";

export async function GET(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const query = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const body: SpeciesCandidatesResponse = { candidates: await speciesIdentifier().search(query) };
    return Response.json(body);
  } catch (error) {
    if (error instanceof SpeciesIdentifierError) {
      return Response.json({ error: "search-unavailable" }, { status: 502 });
    }
    throw error;
  }
}
