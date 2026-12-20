import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { db } from "../db/client";
import { checkIns, plants } from "../db/schema";
import type { PlantLifecycleRepository } from "./plant-lifecycle-service";

const owned = (ownerId: string, plantId: string) => and(eq(plants.id, plantId), eq(plants.ownerId, ownerId));

export const drizzlePlantLifecycleRepository: PlantLifecycleRepository = {
  async setArchived(ownerId, plantId, archived) {
    const updated = await db.update(plants).set({ archived }).where(owned(ownerId, plantId)).returning({ id: plants.id });
    return updated.length > 0;
  },

  async loadForDelete(ownerId, plantId) {
    const [[plant], photos, shared] = await Promise.all([
      db.select({ nickname: plants.nickname, archived: plants.archived }).from(plants).where(owned(ownerId, plantId)),
      db.select({ pathname: checkIns.photoPathname }).from(checkIns).where(eq(checkIns.plantId, plantId)),
      db
        .select({ pathname: checkIns.photoPathname })
        .from(checkIns)
        .innerJoin(plants, eq(plants.id, checkIns.plantId))
        .where(and(eq(plants.ownerId, ownerId), ne(checkIns.plantId, plantId))),
    ]);
    // The Check-in queries are keyed by plantId; only an owned Plant releases them.
    if (!plant) return null;
    const keep = new Set(shared.map((r) => r.pathname));
    return { ...plant, photoPathnames: photos.map((r) => r.pathname).filter((p) => !keep.has(p)) };
  },

  async deleteArchivedPlant(ownerId, plantId) {
    // Check-ins, Health Assessments, Care Plan revisions, Recommendations, Care Notes and
    // Waterings all cascade from the Plant.
    const deleted = await db
      .delete(plants)
      .where(and(owned(ownerId, plantId), eq(plants.archived, true)))
      .returning({ id: plants.id });
    return deleted.length > 0;
  },
};
