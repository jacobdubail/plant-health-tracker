import { identifySpeciesRequestSchema, type SpeciesCandidatesResponse } from "@/contracts/species";
import { requireOwner } from "@/server/auth/owner";
import { isOwnedPhoto, readPhoto } from "@/server/photos";
import { speciesIdentifier } from "@/server/species";
import { SpeciesIdentifierError } from "@/server/species/species-identifier";

export async function POST(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const parsed = identifySpeciesRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid-request" }, { status: 400 });
  const { photoPathname } = parsed.data;
  if (!isOwnedPhoto(gate.ownerId, photoPathname)) return Response.json({ error: "forbidden" }, { status: 403 });

  const photo = await readPhoto(photoPathname);
  if (!photo) return Response.json({ error: "photo-not-found" }, { status: 404 });

  try {
    const body: SpeciesCandidatesResponse = { candidates: await speciesIdentifier().identify(photo) };
    return Response.json(body);
  } catch (error) {
    if (error instanceof SpeciesIdentifierError) {
      return Response.json({ error: "identification-unavailable" }, { status: 502 });
    }
    throw error;
  }
}
