import "server-only";
import { auth } from "@clerk/nextjs/server";
import { decideOwner, type OwnerDecision } from "./owner-policy";

export async function getOwnerDecision(): Promise<OwnerDecision> {
  const { userId } = await auth();
  return decideOwner(userId, {
    ownerUserId: process.env.OWNER_USER_ID,
    ownerDataId: process.env.OWNER_DATA_ID,
  });
}

/** For route handlers: the owner's id, or a 401/403 JSON response. */
export async function requireOwner(): Promise<{ ownerId: string } | { response: Response }> {
  const decision = await getOwnerDecision();
  if (decision.kind === "owner") return { ownerId: decision.ownerId };
  const status = decision.kind === "signed-out" ? 401 : 403;
  return { response: Response.json({ error: decision.kind }, { status }) };
}
