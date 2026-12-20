import "server-only";
import { db } from "../db/client";
import { carePlanRevisions, checkIns, healthAssessments, plants, recommendations, species, waterings } from "../db/schema";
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
};
