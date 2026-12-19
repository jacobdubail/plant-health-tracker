import "server-only";
import { and, asc, eq } from "drizzle-orm";
import type { PlantSummary } from "@/contracts/plants";
import { db } from "./db/client";
import { plants } from "./db/schema";

export async function listPlants(ownerId: string): Promise<PlantSummary[]> {
  const rows = await db
    .select()
    .from(plants)
    .where(and(eq(plants.ownerId, ownerId), eq(plants.archived, false)))
    .orderBy(asc(plants.createdAt));
  return rows.map((p) => ({ id: p.id, nickname: p.nickname, archived: p.archived, createdAt: p.createdAt.toISOString() }));
}
