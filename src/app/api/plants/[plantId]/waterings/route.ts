import { z } from "zod";
import { logWateringRequestSchema, type LogWateringResponse } from "@/contracts/plants";
import type { WateringHistoryResponse } from "@/contracts/waterings";
import { requireOwner } from "@/server/auth/owner";
import { logWatering, PlantNotFoundError } from "@/server/plants";
import { wateringService } from "@/server/waterings";

/** The Plant's Watering history, newest first. */
export async function GET(_request: Request, ctx: RouteContext<"/api/plants/[plantId]/waterings">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const { plantId } = await ctx.params;
  if (!z.uuid().safeParse(plantId).success) return Response.json({ error: "not-found" }, { status: 404 });

  try {
    const history = await wateringService().history(gate.ownerId, plantId);
    const body: WateringHistoryResponse = {
      waterings: history.map((w) => ({ id: w.id, wateredOn: w.wateredOn, createdAt: w.createdAt.toISOString() })),
    };
    return Response.json(body);
  } catch (error) {
    if (error instanceof PlantNotFoundError) return Response.json({ error: "not-found" }, { status: 404 });
    throw error;
  }
}

/** Logs a Watering for one Plant; its next due date then counts from this Watering. */
export async function POST(request: Request, ctx: RouteContext<"/api/plants/[plantId]/waterings">): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const { plantId } = await ctx.params;
  if (!z.uuid().safeParse(plantId).success) return Response.json({ error: "not-found" }, { status: 404 });

  // An empty body means "watered today".
  const text = await request.text();
  const json: unknown = text ? await Promise.resolve().then(() => JSON.parse(text)).catch(() => null) : {};
  const parsed = logWateringRequestSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "invalid-request", issues: parsed.error.issues }, { status: 400 });
  }

  try {
    const body: LogWateringResponse = await logWatering(gate.ownerId, plantId, parsed.data.wateredOn);
    return Response.json(body, { status: 201 });
  } catch (error) {
    if (error instanceof PlantNotFoundError) return Response.json({ error: "not-found" }, { status: 404 });
    if (error instanceof RangeError) return Response.json({ error: "invalid-request", message: error.message }, { status: 400 });
    throw error;
  }
}
