import type { PushNotification, SendResult } from "@/contracts/push";

export interface StoredSubscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export type DeliveryOutcome = { ok: true } | { ok: false; statusCode: number | null };

/** Delivers one encrypted payload to one subscription (web-push in production). */
export interface PushTransport {
  deliver(subscription: StoredSubscription, payload: string): Promise<DeliveryOutcome>;
}

export interface PushSubscriptionStore {
  listForOwner(ownerId: string): Promise<StoredSubscription[]>;
  removeByEndpoints(endpoints: string[]): Promise<void>;
}

/** Push services answer 404/410 when a subscription has expired or been revoked. */
const GONE_STATUSES = new Set([404, 410]);

export interface PushSender {
  sendToOwner(ownerId: string, notification: PushNotification): Promise<SendResult>;
}

export function createPushSender(deps: { transport: PushTransport; store: PushSubscriptionStore }): PushSender {
  return {
    async sendToOwner(ownerId, notification) {
      const subscriptions = await deps.store.listForOwner(ownerId);
      const payload = JSON.stringify(notification);
      const outcomes = await Promise.all(subscriptions.map((s) => deps.transport.deliver(s, payload)));

      const gone = subscriptions
        .filter((_, i) => {
          const outcome = outcomes[i];
          return !outcome.ok && outcome.statusCode !== null && GONE_STATUSES.has(outcome.statusCode);
        })
        .map((s) => s.endpoint);
      if (gone.length > 0) await deps.store.removeByEndpoints(gone);

      const sent = outcomes.filter((o) => o.ok).length;
      return { sent, removed: gone.length, failed: outcomes.length - sent - gone.length };
    },
  };
}
