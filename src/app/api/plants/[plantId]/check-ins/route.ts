import { z } from "zod";
import { createCheckInRequestSchema, type CheckInTimelineResponse, type CreateCheckInResponse } from "@/contracts/check-ins";
import type { PhotoRejection } from "@/contracts/health";
import { invalidate } from "@/server/cache";
import { requireOwner } from "@/server/auth/owner";
import { checkInHistoryService } from "@/server/check-in-history";
import { checkInService } from "@/server/check-ins";
import { CheckInPhotoNotFoundError } from "@/server/check-ins/check-in-service";
import { HealthAssessorError } from "@/server/health/health-assessor";
import { getOwnerSettings } from "@/server/owner-settings";
import { confirmVariants, isOwnedPhoto } from "@/server/photos";
import { loadPlants, PlantNotFoundError } from "@/server/plants";

/** The Plant's photo timeline: Check-ins oldest first, with signed photo links at each size. */
export async function GET(_request: Request, ctx: RouteContext<"/api/plants/[plantId]/check-ins">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  const { plantId } = await ctx.params;
  if (!z.uuid().safeParse(plantId).success) return Response.json({ error: "not-found" }, { status: 404 });

  try {
    const timeline = await checkInHistoryService().timeline(gate.ownerId, plantId);
    const body: CheckInTimelineResponse = {
      checkIns: timeline.map(({ takenAt, ...entry }) => ({ ...entry, takenAt: takenAt.toISOString() })),
    };
    return Response.json(body);
  } catch (error) {
    if (error instanceof PlantNotFoundError) return Response.json({ error: "not-found" }, { status: 404 });
    throw error;
  }
}

/** A new Check-in for a Plant; nothing is saved unless the photo is accepted. */
export async function POST(request: Request, ctx: RouteContext<"/api/plants/[plantId]/check-ins">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const { plantId } = await ctx.params;
  if (!z.uuid().safeParse(plantId).success) return Response.json({ error: "not-found" }, { status: 404 });

  const parsed = createCheckInRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });
  }
  const { photoPathname } = parsed.data;
  if (!isOwnedPhoto(gate.ownerId, photoPathname)) return Response.json({ error: "forbidden" }, { status: 403 });

  const [settings, photoVariants] = await Promise.all([
    getOwnerSettings(gate.ownerId),
    confirmVariants(photoPathname, parsed.data.photoVariants),
  ]);
  let result;
  try {
    result = await checkInService().checkIn({
      ownerId: gate.ownerId,
      plantId: plantId.toLowerCase(),
      photoPathname,
      photoVariants,
      timeZone: settings.timezone,
    });
  } catch (error) {
    if (error instanceof PlantNotFoundError) return Response.json({ error: "not-found" }, { status: 404 });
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

  invalidate({ kind: "check-in", ownerId: gate.ownerId, plantId });
  const {
    plants: [plant],
  } = await loadPlants(gate.ownerId, { plantIds: [plantId.toLowerCase()], fresh: true });
  const body: CreateCheckInResponse = {
    checkIn: { id: result.checkInId, takenAt: result.takenAt.toISOString() },
    assessment: result.assessment,
    carePlanRevision: result.carePlanRevision,
    recommendations: result.recommendations.map((r) => ({ ...r, status: "open", looksResolved: false, notes: [] })),
    plant,
  };
  return Response.json(body, { status: 201 });
}
