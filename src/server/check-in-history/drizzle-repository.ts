import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "../db/client";
import { checkIns, healthAssessments, plants } from "../db/schema";
import type { CheckInHistoryRepository } from "./check-in-history-service";

/** `check_ins` has no owner column, so ownership always goes through `plants`. */
export const drizzleCheckInHistoryRepository: CheckInHistoryRepository = {
  async isOwnedPlant(ownerId, plantId) {
    const rows = await db
      .select({ id: plants.id })
      .from(plants)
      .where(and(eq(plants.id, plantId), eq(plants.ownerId, ownerId)));
    return rows.length > 0;
  },

  async listCheckIns(plantId) {
    return db
      .select({
        id: checkIns.id,
        takenAt: checkIns.takenAt,
        photoPathname: checkIns.photoPathname,
        photoVariants: checkIns.photoVariants,
        photoFocus: checkIns.photoFocus,
        status: healthAssessments.status,
      })
      .from(checkIns)
      .innerJoin(healthAssessments, eq(healthAssessments.checkInId, checkIns.id))
      .where(eq(checkIns.plantId, plantId))
      .orderBy(asc(checkIns.takenAt));
  },

  async findCheckIn(ownerId, plantId, checkInId) {
    const [row] = await db
      .select({
        id: checkIns.id,
        takenAt: checkIns.takenAt,
        photoPathname: checkIns.photoPathname,
        photoVariants: checkIns.photoVariants,
        photoFocus: checkIns.photoFocus,
        status: healthAssessments.status,
        summary: healthAssessments.summary,
        issues: healthAssessments.issues,
        comparison: healthAssessments.comparison,
        plantId: plants.id,
        nickname: plants.nickname,
      })
      .from(checkIns)
      .innerJoin(healthAssessments, eq(healthAssessments.checkInId, checkIns.id))
      .innerJoin(plants, eq(plants.id, checkIns.plantId))
      .where(and(eq(checkIns.id, checkInId), eq(checkIns.plantId, plantId), eq(plants.ownerId, ownerId)));
    if (!row) return null;
    const { plantId: id, nickname, ...checkIn } = row;
    return { ...checkIn, plant: { id, nickname } };
  },
};
