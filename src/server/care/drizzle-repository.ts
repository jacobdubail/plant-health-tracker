import "server-only";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { db } from "../db/client";
import { careNotes, plants, recommendations } from "../db/schema";
import type { CareRepository } from "./care-service";

/** `recommendations` and `care_notes` have no owner column, so ownership always goes through `plants`. */
const activeOwned = (ownerId: string) => and(eq(plants.ownerId, ownerId), eq(plants.archived, false));

export const drizzleCareRepository: CareRepository = {
  async isActivePlant(ownerId, plantId) {
    const rows = await db
      .select({ id: plants.id })
      .from(plants)
      .where(and(eq(plants.id, plantId), activeOwned(ownerId)));
    return rows.length > 0;
  },

  async ownsPlant(ownerId, plantId) {
    const rows = await db
      .select({ id: plants.id })
      .from(plants)
      .where(and(eq(plants.id, plantId), eq(plants.ownerId, ownerId)));
    return rows.length > 0;
  },

  async listOpenRecommendations(plantId) {
    const rows = await db
      .select({
        id: recommendations.id,
        title: recommendations.title,
        detail: recommendations.detail,
        createdAt: recommendations.createdAt,
        looksResolved: recommendations.looksResolved,
        notes: recommendations.notes,
      })
      .from(recommendations)
      .where(and(eq(recommendations.plantId, plantId), eq(recommendations.status, "open")))
      .orderBy(asc(recommendations.createdAt));
    return rows.map((r) => ({ ...r, notes: r.notes.map((n) => ({ ...n, at: new Date(n.at) })) }));
  },

  async closeRecommendation({ ownerId, plantId, recommendationId, status, closedAt, note }) {
    // One statement, so the close and its Care Note land together or not at all. The
    // note CTE reads from `closed`, so it is written only when the update matched a row.
    const at = closedAt.toISOString();
    const result = await db.execute<{ id: string; title: string }>(sql`
      with closed as (
        update ${recommendations} r
        set status = ${status}, closed_at = ${at}::timestamptz
        from ${plants} p
        where r.id = ${recommendationId}
          and r.plant_id = ${plantId}
          and r.status = 'open'
          and p.id = r.plant_id
          and p.owner_id = ${ownerId}
          and p.archived = false
        returning r.id, r.plant_id, r.title
      ), note as (
        insert into ${careNotes} (id, plant_id, recommendation_id, body, created_at)
        select ${note?.id ?? null}::uuid, plant_id, id, ${note?.body ?? null}::text, ${at}::timestamptz
        from closed
        where ${note?.body ?? null}::text is not null
        returning id
      )
      select id, title from closed
    `);
    return result.rows[0] ?? null;
  },

  async insertCareNote(note) {
    await db.insert(careNotes).values(note);
  },

  async listCareNotes(plantId) {
    const rows = await db
      .select({
        id: careNotes.id,
        body: careNotes.body,
        createdAt: careNotes.createdAt,
        recommendationId: recommendations.id,
        recommendationTitle: recommendations.title,
      })
      .from(careNotes)
      .leftJoin(recommendations, eq(recommendations.id, careNotes.recommendationId))
      .where(eq(careNotes.plantId, plantId))
      .orderBy(desc(careNotes.createdAt));
    return rows.map(({ recommendationId, recommendationTitle, ...note }) => ({
      ...note,
      recommendation: recommendationId && recommendationTitle ? { id: recommendationId, title: recommendationTitle } : null,
    }));
  },

  async countOpenRecommendations(ownerId) {
    const [row] = await db
      .select({ n: count() })
      .from(recommendations)
      .innerJoin(plants, eq(plants.id, recommendations.plantId))
      .where(and(eq(recommendations.status, "open"), activeOwned(ownerId)));
    return row?.n ?? 0;
  },
};
