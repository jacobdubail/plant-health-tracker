/**
 * Cache tags for owner data, and which tags each kind of write invalidates.
 *
 * - `owner:<ownerId>`: owner-wide reads: settings, every Plant's summary (Plant list,
 *   Today, each Plant page's header and Next Watering), the open Recommendation count.
 * - `plant:<plantId>`: one Plant's sections: Check-ins, Health Assessment, Care Plan
 *   history, Recommendations, Care Notes, Watering history.
 *
 * Cached reads hold raw rows only. "Due today", overdue labels and local dates are
 * computed outside the cache, and photo links are signed outside it, so no cached
 * entry goes stale with the clock.
 */
export const ownerTag = (ownerId: string) => `owner:${ownerId}`;
export const plantTag = (plantId: string) => `plant:${plantId.toLowerCase()}`;

export type OwnerWrite =
  | { kind: "plant-added"; ownerId: string; plantId: string }
  /** Edit, archive, unarchive or permanent delete. */
  | { kind: "plant-changed"; ownerId: string; plantId: string }
  | { kind: "check-in"; ownerId: string; plantId: string }
  /** Logged or undone. */
  | { kind: "waterings"; ownerId: string; plantIds: readonly string[] }
  /** Done or dismissed, with any Care Note it adds. */
  | { kind: "recommendation"; ownerId: string; plantId: string }
  | { kind: "care-note"; ownerId: string; plantId: string }
  | { kind: "settings"; ownerId: string };

export function tagsForWrite(write: OwnerWrite): string[] {
  switch (write.kind) {
    case "settings":
      return [ownerTag(write.ownerId)];
    case "waterings":
      return [ownerTag(write.ownerId), ...new Set(write.plantIds.map(plantTag))];
    // Care Notes show only on their Plant's page.
    case "care-note":
      return [plantTag(write.plantId)];
    case "plant-added":
    case "plant-changed":
    case "check-in":
    case "recommendation":
      return [ownerTag(write.ownerId), plantTag(write.plantId)];
  }
}
