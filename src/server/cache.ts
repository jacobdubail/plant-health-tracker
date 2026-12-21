import "server-only";
import { revalidateTag } from "next/cache";
import { tagsForWrite, type OwnerWrite } from "./cache-tags";

export { ownerTag, plantTag } from "./cache-tags";

/**
 * Lifetime of cached owner data. Writes invalidate their tags, so time only bounds how
 * long a missed invalidation could show old data.
 */
export const OWNER_DATA_LIFE = { stale: 30, revalidate: 15 * 60, expire: 60 * 60 } as const;

/**
 * Expires every tag a write touches. `expire: 0` makes the next read wait for fresh data
 * instead of serving stale (`updateTag` does the same but only works in Server Actions).
 * Call it after the write commits and before reading anything back.
 */
export function invalidate(write: OwnerWrite): void {
  for (const tag of tagsForWrite(write)) revalidateTag(tag, { expire: 0 });
}
