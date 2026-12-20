import "server-only";
import { z } from "zod";
import { PlantNotFoundError } from "../waterings/watering-service";
import { RecommendationNotFoundError } from "./care-service";

const uuid = z.uuid();

export const notFound = () => Response.json({ error: "not-found" }, { status: 404 });

/** True when every path id is a uuid; anything else is a 404, never a 500 from Postgres. */
export const areUuids = (...ids: string[]) => ids.every((id) => uuid.safeParse(id).success);

/** Missing, closed, archived or someone else's: all 404, so nothing leaks. */
export function notFoundFor(error: unknown): Response | null {
  return error instanceof PlantNotFoundError || error instanceof RecommendationNotFoundError ? notFound() : null;
}

/** An empty body is `{}`; malformed JSON is null so the schema rejects it. */
export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
