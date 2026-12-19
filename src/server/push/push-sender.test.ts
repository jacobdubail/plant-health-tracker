import { describe, expect, it } from "vitest";
import type { PushNotification } from "@/contracts/push";
import {
  createPushSender,
  type DeliveryOutcome,
  type PushSubscriptionStore,
  type StoredSubscription,
} from "./push-sender";

const notification: PushNotification = { title: "Watering Day", body: "2 Plants due", url: "/" };

function sub(endpoint: string): StoredSubscription {
  return { endpoint, p256dh: "p", auth: "a" };
}

function memoryStore(initial: Record<string, StoredSubscription[]>): PushSubscriptionStore & { all(): string[] } {
  const byOwner = new Map(Object.entries(initial));
  return {
    async listForOwner(ownerId) {
      return byOwner.get(ownerId) ?? [];
    },
    async removeByEndpoints(endpoints) {
      for (const [owner, subs] of byOwner) byOwner.set(owner, subs.filter((s) => !endpoints.includes(s.endpoint)));
    },
    all() {
      return [...byOwner.values()].flat().map((s) => s.endpoint);
    },
  };
}

function fakeTransport(outcomes: Record<string, DeliveryOutcome>) {
  const delivered: { endpoint: string; payload: string }[] = [];
  return {
    delivered,
    async deliver(subscription: StoredSubscription, payload: string): Promise<DeliveryOutcome> {
      delivered.push({ endpoint: subscription.endpoint, payload });
      return outcomes[subscription.endpoint] ?? { ok: true };
    },
  };
}

describe("PushSender", () => {
  it("sends the notification to every device the owner subscribed", async () => {
    const store = memoryStore({ owner: [sub("https://push/phone"), sub("https://push/desktop")], other: [sub("https://push/x")] });
    const transport = fakeTransport({});
    const result = await createPushSender({ transport, store }).sendToOwner("owner", notification);

    expect(result).toEqual({ sent: 2, removed: 0, failed: 0 });
    expect(transport.delivered.map((d) => d.endpoint)).toEqual(["https://push/phone", "https://push/desktop"]);
    expect(JSON.parse(transport.delivered[0].payload)).toEqual(notification);
  });

  it("removes subscriptions that come back expired or gone", async () => {
    const store = memoryStore({ owner: [sub("https://push/ok"), sub("https://push/404"), sub("https://push/410")] });
    const transport = fakeTransport({
      "https://push/404": { ok: false, statusCode: 404 },
      "https://push/410": { ok: false, statusCode: 410 },
    });
    const result = await createPushSender({ transport, store }).sendToOwner("owner", notification);

    expect(result).toEqual({ sent: 1, removed: 2, failed: 0 });
    expect(store.all()).toEqual(["https://push/ok"]);
  });

  it("keeps subscriptions after transient failures", async () => {
    const store = memoryStore({ owner: [sub("https://push/500"), sub("https://push/network")] });
    const transport = fakeTransport({
      "https://push/500": { ok: false, statusCode: 500 },
      "https://push/network": { ok: false, statusCode: null },
    });
    const result = await createPushSender({ transport, store }).sendToOwner("owner", notification);

    expect(result).toEqual({ sent: 0, removed: 0, failed: 2 });
    expect(store.all()).toHaveLength(2);
  });

  it("does nothing when the owner has no devices", async () => {
    const transport = fakeTransport({});
    const result = await createPushSender({ transport, store: memoryStore({}) }).sendToOwner("owner", notification);
    expect(result).toEqual({ sent: 0, removed: 0, failed: 0 });
    expect(transport.delivered).toEqual([]);
  });
});
