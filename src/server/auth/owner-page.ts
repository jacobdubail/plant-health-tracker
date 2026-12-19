import "server-only";
import { redirect } from "next/navigation";
import { getOwnerDecision } from "./owner";

/** For pages: the owner's id, redirecting everyone else. Call inside a Suspense boundary. */
export async function requireOwnerPage(): Promise<string> {
  const decision = await getOwnerDecision();
  if (decision.kind === "signed-out") redirect("/sign-in");
  if (decision.kind === "forbidden") redirect("/not-authorized");
  return decision.ownerId;
}
