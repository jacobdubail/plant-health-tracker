import "server-only";
import { sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { OWNER_DATA_LIFE, ownerTag } from "./cache";
import { db } from "./db/client";
import { ownerSettings } from "./db/schema";

export type OwnerSettings = typeof ownerSettings.$inferSelect;

/** Creates the owner's settings row with defaults on first use; no-op afterwards. */
export async function ensureOwnerSettings(ownerId: string): Promise<void> {
  await db.insert(ownerSettings).values({ ownerId }).onConflictDoNothing();
}

/** The owner's settings, created with defaults on first use. Cached; a settings save invalidates it. */
export async function getOwnerSettings(ownerId: string): Promise<OwnerSettings> {
  "use cache: remote";
  cacheTag(ownerTag(ownerId));
  cacheLife(OWNER_DATA_LIFE);
  const [row] = await db
    .insert(ownerSettings)
    .values({ ownerId })
    .onConflictDoUpdate({ target: ownerSettings.ownerId, set: { ownerId: sql`excluded.owner_id` } })
    .returning();
  return row;
}

/**
 * Replaces the owner's Watering Days and timezone. Nothing stores due dates, so every
 * Plant re-snaps on the next read. Input must already be validated by the contract.
 */
export async function saveWateringSettings(
  ownerId: string,
  settings: Pick<OwnerSettings, "wateringWeekdays" | "timezone">,
): Promise<OwnerSettings> {
  const [row] = await db
    .insert(ownerSettings)
    .values({ ownerId, ...settings })
    .onConflictDoUpdate({ target: ownerSettings.ownerId, set: { ...settings, updatedAt: new Date() } })
    .returning();
  return row;
}
