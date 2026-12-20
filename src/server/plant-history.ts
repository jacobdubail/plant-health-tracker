import "server-only";
import { and, desc, eq } from "drizzle-orm";
import type { HealthAssessmentView } from "@/contracts/health";
import { localDateIn, type LocalDate } from "@/domain/local-date";
import type { CarePlanRevisionEntry } from "@/lib/care-plan-history";
import { db } from "./db/client";
import { carePlanRevisions, checkIns, healthAssessments, plants } from "./db/schema";

/** Child tables have no owner column, so every read joins through the owner's Plant. */
const ownedPlant = (ownerId: string, plantId: string) => and(eq(plants.id, plantId), eq(plants.ownerId, ownerId));

/** Every Care Plan revision, newest first, dated in the owner's timezone. */
export async function carePlanHistory(ownerId: string, plantId: string, timeZone: string): Promise<CarePlanRevisionEntry[]> {
  const rows = await db
    .select({
      createdAt: carePlanRevisions.createdAt,
      intervalDays: carePlanRevisions.intervalDays,
      toleranceDays: carePlanRevisions.toleranceDays,
      rationale: carePlanRevisions.rationale,
    })
    .from(carePlanRevisions)
    .innerJoin(plants, eq(plants.id, carePlanRevisions.plantId))
    .where(ownedPlant(ownerId, plantId))
    .orderBy(desc(carePlanRevisions.createdAt));
  return rows.map(({ createdAt, ...plan }) => ({ on: localDateIn(createdAt, timeZone), ...plan }));
}

export interface LatestAssessment extends HealthAssessmentView {
  takenOn: LocalDate;
}

/** The Health Assessment of the Plant's latest Check-in, or null before its first. */
export async function latestAssessment(ownerId: string, plantId: string, timeZone: string): Promise<LatestAssessment | null> {
  const [row] = await db
    .select({
      takenAt: checkIns.takenAt,
      status: healthAssessments.status,
      summary: healthAssessments.summary,
      issues: healthAssessments.issues,
      comparison: healthAssessments.comparison,
    })
    .from(checkIns)
    .innerJoin(healthAssessments, eq(healthAssessments.checkInId, checkIns.id))
    .innerJoin(plants, eq(plants.id, checkIns.plantId))
    .where(ownedPlant(ownerId, plantId))
    .orderBy(desc(checkIns.takenAt))
    .limit(1);
  if (!row) return null;
  const { takenAt, ...assessment } = row;
  return { takenOn: localDateIn(takenAt, timeZone), ...assessment };
}
