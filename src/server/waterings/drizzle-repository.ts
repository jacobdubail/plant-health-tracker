import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../db/client";
import { plants, waterings } from "../db/schema";
import type { WateringRepository } from "./watering-service";

const columns = {
  id: waterings.id,
  plantId: waterings.plantId,
  wateredOn: waterings.wateredOn,
  createdAt: waterings.createdAt,
};

/** `waterings` has no owner column, so ownership always goes through `plants`. */
function activePlantsOf(ownerId: string) {
  return db
    .select({ id: plants.id })
    .from(plants)
    .where(and(eq(plants.ownerId, ownerId), eq(plants.archived, false)));
}

export const drizzleWateringRepository: WateringRepository = {
  async findActivePlantIds(ownerId, plantIds) {
    const rows = await db
      .select({ id: plants.id })
      .from(plants)
      .where(and(eq(plants.ownerId, ownerId), eq(plants.archived, false), inArray(plants.id, plantIds)));
    return rows.map((r) => r.id);
  },

  async ownsPlant(ownerId, plantId) {
    const rows = await db
      .select({ id: plants.id })
      .from(plants)
      .where(and(eq(plants.ownerId, ownerId), eq(plants.id, plantId)));
    return rows.length > 0;
  },

  async insertWaterings(plantIds, wateredOn) {
    // One multi-row statement is atomic; a day already logged stays as it was.
    await db
      .insert(waterings)
      .values(plantIds.map((plantId) => ({ plantId, wateredOn })))
      .onConflictDoNothing();
    return db
      .select(columns)
      .from(waterings)
      .where(and(inArray(waterings.plantId, plantIds), eq(waterings.wateredOn, wateredOn)));
  },

  async listWaterings(plantId) {
    return db
      .select(columns)
      .from(waterings)
      .where(eq(waterings.plantId, plantId))
      .orderBy(desc(waterings.wateredOn));
  },

  async deleteWatering(ownerId, plantId, wateringId) {
    const deleted = await db
      .delete(waterings)
      .where(
        and(
          eq(waterings.id, wateringId),
          eq(waterings.plantId, plantId),
          inArray(waterings.plantId, activePlantsOf(ownerId)),
        ),
      )
      .returning({ id: waterings.id });
    return deleted.length > 0;
  },
};
