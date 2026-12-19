import "server-only";
import { db } from "./db/client";
import { ownerSettings } from "./db/schema";

/** Creates the owner's settings row with defaults on first use; no-op afterwards. */
export async function ensureOwnerSettings(ownerId: string): Promise<void> {
  await db.insert(ownerSettings).values({ ownerId }).onConflictDoNothing();
}
