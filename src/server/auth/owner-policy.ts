/**
 * Single-owner gate. Production's Clerk plan has no allowlist, so this is the only
 * lock there: any GitHub account can sign in to Clerk, but only the owner gets data.
 * Fails closed when OWNER_USER_ID is unset.
 *
 * `ownerDataId` decouples the data owner from the Clerk user: dev and production
 * Clerk instances issue different user ids, but every environment shares one
 * database, so all of them must read and write rows under the same owner id.
 * Unset, the Clerk user id is the owner id.
 */
export type OwnerDecision =
  | { kind: "owner"; ownerId: string }
  | { kind: "signed-out" }
  | { kind: "forbidden" };

export type OwnerConfig = {
  ownerUserId: string | undefined;
  ownerDataId?: string | undefined;
};

export function decideOwner(userId: string | null, { ownerUserId, ownerDataId }: OwnerConfig): OwnerDecision {
  if (!userId) return { kind: "signed-out" };
  if (!ownerUserId || userId !== ownerUserId) return { kind: "forbidden" };
  return { kind: "owner", ownerId: ownerDataId || userId };
}
