import type { SendResult } from "@/contracts/push";
import { requireOwner } from "@/server/auth/owner";
import { pushSender } from "@/server/push";

/** Sends a test notification to every device the owner subscribed. */
export async function POST(): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const result: SendResult = await pushSender().sendToOwner(gate.ownerId, {
    title: "Plants",
    body: "Notifications are working.",
    url: "/",
    tag: "test",
  });
  return Response.json(result);
}
