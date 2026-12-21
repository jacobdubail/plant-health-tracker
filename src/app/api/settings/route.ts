import { updateWateringSettingsRequestSchema, type WateringSettingsResponse } from "@/contracts/settings";
import { invalidate } from "@/server/cache";
import { requireOwner } from "@/server/auth/owner";
import { getOwnerSettings, saveWateringSettings, type OwnerSettings } from "@/server/owner-settings";

function toResponse({ wateringWeekdays, timezone }: OwnerSettings): WateringSettingsResponse {
  return { wateringWeekdays, timezone };
}

export async function GET(): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;
  return Response.json(toResponse(await getOwnerSettings(gate.ownerId)));
}

/** Replaces the Watering Days and timezone. Plants re-snap on the next read. */
export async function PUT(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const parsed = updateWateringSettingsRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });
  }
  const saved = await saveWateringSettings(gate.ownerId, parsed.data);
  invalidate({ kind: "settings", ownerId: gate.ownerId });
  return Response.json(toResponse(saved));
}
