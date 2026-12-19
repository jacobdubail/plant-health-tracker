import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./db/client";
import { ownerSettings } from "./db/schema";

export type OwnerSettings = typeof ownerSettings.$inferSelect;

/** Creates the owner's settings row with defaults on first use; no-op afterwards. */
export async function ensureOwnerSettings(ownerId: string): Promise<void> {
  await db.insert(ownerSettings).values({ ownerId }).onConflictDoNothing();
}

/** The owner's settings, created with defaults on first use, in one round trip. */
export async function getOwnerSettings(ownerId: string): Promise<OwnerSettings> {
  const [row] = await db
    .insert(ownerSettings)
    .values({ ownerId })
    .onConflictDoUpdate({ target: ownerSettings.ownerId, set: { ownerId: sql`excluded.owner_id` } })
    .returning();
  return row;
}
