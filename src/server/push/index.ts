import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { sendNotification, WebPushError } from "web-push";
import type { PushSubscriptionInput } from "@/contracts/push";
import { db } from "../db/client";
import { pushSubscriptions } from "../db/schema";
import { createPushSender, type PushSender, type PushSubscriptionStore, type PushTransport } from "./push-sender";

const TTL_SECONDS = 12 * 60 * 60;

const store: PushSubscriptionStore = {
  async listForOwner(ownerId) {
    return db
      .select({ endpoint: pushSubscriptions.endpoint, p256dh: pushSubscriptions.p256dh, auth: pushSubscriptions.auth })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.ownerId, ownerId));
  },
  async removeByEndpoints(endpoints) {
    await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.endpoint, endpoints));
  },
};

function webPushTransport(): PushTransport {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) throw new Error("VAPID keys are not configured");

  return {
    async deliver(subscription, payload) {
      try {
        await sendNotification(
          { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
          payload,
          { vapidDetails: { subject, publicKey, privateKey }, TTL: TTL_SECONDS },
        );
        return { ok: true };
      } catch (error) {
        if (error instanceof WebPushError) return { ok: false, statusCode: error.statusCode };
        console.error("Push delivery failed", error);
        return { ok: false, statusCode: null };
      }
    },
  };
}

let sender: PushSender | undefined;

export function pushSender(): PushSender {
  sender ??= createPushSender({ transport: webPushTransport(), store });
  return sender;
}

export async function saveSubscription(ownerId: string, input: PushSubscriptionInput, userAgent: string | null) {
  const values = { ownerId, endpoint: input.endpoint, p256dh: input.keys.p256dh, auth: input.keys.auth, userAgent };
  await db
    .insert(pushSubscriptions)
    .values(values)
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: values });
}

export async function removeSubscription(ownerId: string, endpoint: string) {
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.ownerId, ownerId), eq(pushSubscriptions.endpoint, endpoint)));
}
