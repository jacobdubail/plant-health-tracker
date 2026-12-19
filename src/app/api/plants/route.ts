import type { PhotoRejection } from "@/contracts/health";
import {
  createPlantRequestSchema,
  type CreatePlantResponse,
  type ListPlantsResponse,
} from "@/contracts/plants";
import { defaultCommonName } from "@/contracts/species";
import { requireOwner } from "@/server/auth/owner";
import { checkInService } from "@/server/check-ins";
import { CheckInPhotoNotFoundError } from "@/server/check-ins/check-in-service";
import { HealthAssessorError } from "@/server/health/health-assessor";
import { ensureOwnerSettings, getOwnerSettings } from "@/server/owner-settings";
import { isOwnedPhoto, signPhotoLinks } from "@/server/photos";
import { listPlants } from "@/server/plants";

export async function GET(): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  await ensureOwnerSettings(gate.ownerId);
  const body: ListPlantsResponse = { plants: await listPlants(gate.ownerId) };
  return Response.json(body);
}

/** Adds a Plant through its first Check-in; nothing is saved unless the photo is accepted. */
export async function POST(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const parsed = createPlantRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });
  }
  const { species, nickname, photoPathname } = parsed.data;
  if (!isOwnedPhoto(gate.ownerId, photoPathname)) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const settings = await getOwnerSettings(gate.ownerId);
  let result;
  try {
    result = await checkInService().addPlant({
      ownerId: gate.ownerId,
      timeZone: settings.timezone,
      species,
      nickname,
      photoPathname,
    });
  } catch (error) {
    if (error instanceof CheckInPhotoNotFoundError) return Response.json({ error: "photo-not-found" }, { status: 404 });
    if (error instanceof HealthAssessorError) {
      console.error(error, error.cause);
      return Response.json({ error: "assessment-unavailable" }, { status: 502 });
    }
    throw error;
  }

  if (result.kind === "rejected") {
    const body: PhotoRejection = { error: "photo-rejected", verdict: result.verdict, reason: result.reason };
    return Response.json(body, { status: 422 });
  }

  const links = await signPhotoLinks([photoPathname]);
  const body: CreatePlantResponse = {
    plant: {
      id: result.plantId,
      nickname: result.nickname,
      archived: false,
      createdAt: result.takenAt.toISOString(),
      species: { scientificName: species.scientificName, commonName: defaultCommonName(species) },
      photoUrl: links.get(photoPathname) ?? null,
    },
    firstCheckIn: {
      id: result.checkInId,
      assessment: result.assessment,
      carePlan: result.carePlan,
      recommendations: result.recommendations.map((r) => ({ ...r, status: "open", looksResolved: false })),
    },
  };
  return Response.json(body, { status: 201 });
}
