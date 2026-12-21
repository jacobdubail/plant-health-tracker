import { createCareNoteRequestSchema, type CareNotesResponse, type CreateCareNoteResponse } from "@/contracts/care";
import { invalidate } from "@/server/cache";
import { requireOwner } from "@/server/auth/owner";
import { cachedCareService, careService } from "@/server/care";
import { areUuids, notFound, notFoundFor, readJson } from "@/server/care/route-helpers";
import { careNoteView } from "@/server/care/views";

/** The Plant's Care Notes, newest first. */
export async function GET(_request: Request, ctx: RouteContext<"/api/plants/[plantId]/care-notes">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId } = await ctx.params;
  if (!areUuids(plantId)) return notFound();

  try {
    const body: CareNotesResponse = { careNotes: (await cachedCareService().careNotes(gate.ownerId, plantId)).map(careNoteView) };
    return Response.json(body);
  } catch (error) {
    const response = notFoundFor(error);
    if (response) return response;
    throw error;
  }
}

/** Adds a free-text Care Note. */
export async function POST(request: Request, ctx: RouteContext<"/api/plants/[plantId]/care-notes">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId } = await ctx.params;
  if (!areUuids(plantId)) return notFound();

  const parsed = createCareNoteRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });

  try {
    const note = await careService().addCareNote(gate.ownerId, plantId, parsed.data.body);
    invalidate({ kind: "care-note", ownerId: gate.ownerId, plantId });
    const body: CreateCareNoteResponse = { careNote: careNoteView(note) };
    return Response.json(body, { status: 201 });
  } catch (error) {
    const response = notFoundFor(error);
    if (response) return response;
    throw error;
  }
}
