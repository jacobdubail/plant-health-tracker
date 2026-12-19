import { pushSubscriptionSchema, unsubscribeRequestSchema } from "@/contracts/push";
import { requireOwner } from "@/server/auth/owner";
import { removeSubscription, saveSubscription } from "@/server/push";

/** Registers this device for push. Idempotent per endpoint. */
export async function POST(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const parsed = pushSubscriptionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid-request" }, { status: 400 });

  await saveSubscription(gate.ownerId, parsed.data, request.headers.get("user-agent"));
  return new Response(null, { status: 204 });
}

export async function DELETE(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const parsed = unsubscribeRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid-request" }, { status: 400 });

  await removeSubscription(gate.ownerId, parsed.data.endpoint);
  return new Response(null, { status: 204 });
}
