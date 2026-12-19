/**
 * Single-owner gate. Clerk's allowlist blocks sign-up for anyone else; this is the
 * second lock, so a misconfigured Clerk instance still can't expose data.
 * Fails closed when OWNER_USER_ID is unset.
 */
export type OwnerDecision =
  | { kind: "owner"; ownerId: string }
  | { kind: "signed-out" }
  | { kind: "forbidden" };

export function decideOwner(userId: string | null, ownerUserId: string | undefined): OwnerDecision {
  if (!userId) return { kind: "signed-out" };
  if (!ownerUserId || userId !== ownerUserId) return { kind: "forbidden" };
  return { kind: "owner", ownerId: userId };
}
