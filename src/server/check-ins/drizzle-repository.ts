import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db/client";
import {
  carePlanRevisions,
  checkIns,
  healthAssessments,
  plants,
  recommendations,
  species,
  waterings,
  type RecommendationNote,
} from "../db/schema";
import type { CheckInRepository } from "./check-in-service";

export const drizzleCheckInRepository: CheckInRepository = {
  async createPlantWithFirstCheckIn(record) {
    const candidate = record.species;
    const [savedSpecies] = await db
      .insert(species)
      .values({
        scientificName: candidate.scientificName,
        authorship: candidate.authorship,
        commonNames: candidate.commonNames,
        gbifId: candidate.gbifId,
        powoId: candidate.powoId,
      })
      .onConflictDoUpdate({
        target: species.scientificName,
        set: { commonNames: candidate.commonNames, gbifId: candidate.gbifId, powoId: candidate.powoId },
      })
      .returning({ id: species.id });

    const plantId = crypto.randomUUID();
    const checkInId = crypto.randomUUID();
    const first = record.firstWatering;
    const recs = record.recommendations.map((r) => ({ id: crypto.randomUUID(), title: r.title, detail: r.detail }));

    // neon-http has no interactive transactions; batch runs every insert atomically.
    await db.batch([
      db.insert(plants).values({
        id: plantId,
        ownerId: record.ownerId,
        nickname: record.nickname,
        speciesId: savedSpecies.id,
        growingConditions: record.growingConditions,
        firstDueOn: first.kind === "unknown" ? first.dueOn : null,
        createdAt: record.takenAt,
      }),
      db.insert(checkIns).values({ id: checkInId, plantId, photoPathname: record.photoPathname, takenAt: record.takenAt }),
      db.insert(healthAssessments).values({ checkInId, ...record.assessment }),
      db.insert(carePlanRevisions).values({ plantId, checkInId, ...record.carePlan }),
      ...(first.kind === "watered" ? [db.insert(waterings).values({ plantId, wateredOn: first.wateredOn })] : []),
      ...(recs.length
        ? [db.insert(recommendations).values(recs.map((r) => ({ ...r, plantId, sourceCheckInId: checkInId })))]
        : []),
    ]);

    return { plantId, checkInId, recommendations: recs };
  },

  async loadCheckInContext(ownerId, plantId) {
    const [[plant], [previous], [carePlan], open] = await Promise.all([
      db
        .select({ growingConditions: plants.growingConditions, scientificName: species.scientificName, commonNames: species.commonNames })
        .from(plants)
        .innerJoin(species, eq(plants.speciesId, species.id))
        .where(and(eq(plants.id, plantId), eq(plants.ownerId, ownerId), eq(plants.archived, false))),
      db
        .select({
          photoPathname: checkIns.photoPathname,
          takenAt: checkIns.takenAt,
          status: healthAssessments.status,
          summary: healthAssessments.summary,
          issues: healthAssessments.issues,
        })
        .from(checkIns)
        .innerJoin(healthAssessments, eq(healthAssessments.checkInId, checkIns.id))
        .where(eq(checkIns.plantId, plantId))
        .orderBy(desc(checkIns.takenAt))
        .limit(1),
      db
        .select({
          intervalDays: carePlanRevisions.intervalDays,
          toleranceDays: carePlanRevisions.toleranceDays,
          rationale: carePlanRevisions.rationale,
        })
        .from(carePlanRevisions)
        .where(eq(carePlanRevisions.plantId, plantId))
        .orderBy(desc(carePlanRevisions.createdAt))
        .limit(1),
      db
        .select({ id: recommendations.id, title: recommendations.title, detail: recommendations.detail })
        .from(recommendations)
        .where(and(eq(recommendations.plantId, plantId), eq(recommendations.status, "open")))
        .orderBy(asc(recommendations.createdAt)),
    ]);
    // The other queries are keyed by plantId alone; only an owned, active Plant releases them.
    if (!plant) return null;
    return {
      species: { scientificName: plant.scientificName, commonNames: plant.commonNames },
      growingConditions: plant.growingConditions,
      currentCarePlan: carePlan ?? null,
      previous: previous ?? null,
      openRecommendations: open,
    };
  },

  async saveCheckIn(record) {
    const checkInId = crypto.randomUUID();
    const recs = record.recommendations.map((r) => ({ id: crypto.randomUUID(), title: r.title, detail: r.detail }));
    const { plantId, takenAt } = record;
    const at = takenAt.toISOString();
    // Only open Recommendations on this Plant are touched; the status guard also means an
    // Assessment can never reopen or close one.
    const openOnPlant = (ids: string[]) =>
      and(inArray(recommendations.id, ids), eq(recommendations.plantId, plantId), eq(recommendations.status, "open"));
    const notesById = new Map<string, RecommendationNote[]>();
    for (const { recommendationId, note } of record.recommendationNotes) {
      notesById.set(recommendationId, [...(notesById.get(recommendationId) ?? []), { checkInId, note, at }]);
    }

    await db.batch([
      db.insert(checkIns).values({ id: checkInId, plantId, photoPathname: record.photoPathname, takenAt }),
      db.insert(healthAssessments).values({ checkInId, ...record.assessment }),
      ...(record.carePlanRevision
        ? [db.insert(carePlanRevisions).values({ plantId, checkInId, ...record.carePlanRevision, createdAt: takenAt })]
        : []),
      ...(recs.length
        ? [db.insert(recommendations).values(recs.map((r) => ({ ...r, plantId, sourceCheckInId: checkInId })))]
        : []),
      // Append, never replace: earlier Assessments' notes stay.
      ...[...notesById].map(([id, appended]) =>
        db
          .update(recommendations)
          .set({ notes: sql`${recommendations.notes} || ${JSON.stringify(appended)}::jsonb` })
          .where(openOnPlant([id])),
      ),
      ...(record.looksResolved.length
        ? [db.update(recommendations).set({ looksResolved: true }).where(openOnPlant(record.looksResolved))]
        : []),
    ]);

    return { checkInId, recommendations: recs };
  },
};
