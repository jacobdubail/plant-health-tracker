import { describe, expect, it } from "vitest";
import type { DeliveryOutcome, StoredSubscription } from "../push/push-sender";
import { createPushSender } from "../push/push-sender";
import { createReminderDispatcher, reminderNotification, type DispatchLog, type DueToday } from "./reminder-dispatcher";

const OWNER = "owner";
const LA = "America/Los_Angeles";

/** 8:30am Pacific on Wed 2026-01-07 (PST, UTC−8). */
const PST_0830 = new Date("2026-01-07T16:30:00Z");

function memoryLog(): DispatchLog & { claimed: Set<string> } {
  const claimed = new Set<string>();
  return {
    claimed,
    async claim(ownerId, localDate) {
      const key = `${ownerId}|${localDate}`;
      if (claimed.has(key)) return false;
      claimed.add(key);
      return true;
    },
    async release(ownerId, localDate) {
      claimed.delete(`${ownerId}|${localDate}`);
    },
  };
}

/** Real Push Sender over an in-memory subscription store and a fake transport. */
function fakePush(outcomes: Record<string, DeliveryOutcome> = {}, endpoints = ["https://push/phone"]) {
  let subscriptions: StoredSubscription[] = endpoints.map((endpoint) => ({ endpoint, p256dh: "p", auth: "a" }));
  const delivered: { endpoint: string; payload: unknown }[] = [];
  const sender = createPushSender({
    store: {
      listForOwner: async () => subscriptions,
      removeByEndpoints: async (gone) => {
        subscriptions = subscriptions.filter((s) => !gone.includes(s.endpoint));
      },
    },
    transport: {
      async deliver(subscription, payload) {
        delivered.push({ endpoint: subscription.endpoint, payload: JSON.parse(payload) });
        return outcomes[subscription.endpoint] ?? { ok: true };
      },
    },
  });
  return { sender, delivered, endpoints: () => subscriptions.map((s) => s.endpoint) };
}

function setup({ due, now = PST_0830, push = fakePush(), timeZone = LA }: { due: DueToday; now?: Date; push?: ReturnType<typeof fakePush>; timeZone?: string }) {
  const log = memoryLog();
  let clock = now;
  const dispatcher = createReminderDispatcher({
    owners: async () => [OWNER],
    timeZoneOf: async () => timeZone,
    dueToday: async () => due,
    log,
    pushSender: push.sender,
    now: () => clock,
  });
  return { dispatcher, log, push, setNow: (d: Date) => (clock = d) };
}

const plants = (...nicknames: string[]) => nicknames.map((nickname) => ({ nickname }));
const nothing: DueToday = { water: [], checkIns: [] };

describe("ReminderDispatcher", () => {
  it("sends nothing when nothing is due", async () => {
    const { dispatcher, push, log } = setup({ due: nothing });
    expect(await dispatcher.dispatch()).toEqual([{ ownerId: OWNER, status: "nothing-due", today: "2026-01-07" }]);
    expect(push.delivered).toEqual([]);
    expect(log.claimed.size).toBe(0);
  });

  it("sends one notification naming the due Plants and opening the Today view", async () => {
    const { dispatcher, push } = setup({ due: { water: plants("Fern", "Pothos"), checkIns: [] } });
    const [outcome] = await dispatcher.dispatch();
    expect(outcome).toMatchObject({ status: "sent", result: { sent: 1, removed: 0, failed: 0 } });
    expect(push.delivered).toEqual([
      {
        endpoint: "https://push/phone",
        payload: { title: "Water 2 Plants", body: "Fern, Pothos.", url: "/", tag: "daily-reminder" },
      },
    ]);
  });

  it("includes Check-in Reminders", async () => {
    const { dispatcher, push } = setup({ due: { water: plants("Fern"), checkIns: plants("Monstera") } });
    await dispatcher.dispatch();
    expect(push.delivered[0].payload).toMatchObject({ title: "Water 1 Plant", body: "Fern. Check-in due: Monstera." });
  });

  it("sends Check-in Reminders even when no Plant needs water", async () => {
    const { dispatcher, push } = setup({ due: { water: [], checkIns: plants("Monstera") } });
    await dispatcher.dispatch();
    expect(push.delivered[0].payload).toMatchObject({ title: "1 Check-in due", body: "Check-in due: Monstera." });
  });

  it("never sends twice on the same local date", async () => {
    const { dispatcher, push, setNow } = setup({ due: { water: plants("Fern"), checkIns: [] } });
    await dispatcher.dispatch();
    setNow(new Date("2026-01-07T16:45:00Z")); // next run, 8:45 Pacific
    expect(await dispatcher.dispatch()).toEqual([{ ownerId: OWNER, status: "already-sent", today: "2026-01-07" }]);
    expect(push.delivered).toHaveLength(1);
  });

  it("sends again the next day", async () => {
    const { dispatcher, push, setNow } = setup({ due: { water: plants("Fern"), checkIns: [] } });
    await dispatcher.dispatch();
    setNow(new Date("2026-01-08T16:30:00Z"));
    await dispatcher.dispatch();
    expect(push.delivered).toHaveLength(2);
  });

  it("removes expired subscriptions while delivering to the rest", async () => {
    const push = fakePush({ "https://push/old": { ok: false, statusCode: 410 } }, ["https://push/phone", "https://push/old"]);
    const { dispatcher } = setup({ due: { water: plants("Fern"), checkIns: [] }, push });
    const [outcome] = await dispatcher.dispatch();
    expect(outcome).toMatchObject({ status: "sent", result: { sent: 1, removed: 1, failed: 0 } });
    expect(push.endpoints()).toEqual(["https://push/phone"]);
  });

  it("releases the day when every device fails, so the next run retries", async () => {
    const push = fakePush({ "https://push/phone": { ok: false, statusCode: 503 } });
    const { dispatcher, log } = setup({ due: { water: plants("Fern"), checkIns: [] }, push });
    expect((await dispatcher.dispatch())[0].status).toBe("failed");
    expect(log.claimed.size).toBe(0);
  });

  it("releases the day when every subscription has expired", async () => {
    const push = fakePush({ "https://push/phone": { ok: false, statusCode: 410 } });
    const { dispatcher, log } = setup({ due: { water: plants("Fern"), checkIns: [] }, push });
    expect(await dispatcher.dispatch()).toMatchObject([{ status: "failed", result: { sent: 0, removed: 1, failed: 0 } }]);
    expect(log.claimed.size).toBe(0);
  });

  it("releases the day when the Push Sender throws", async () => {
    const log = memoryLog();
    const dispatcher = createReminderDispatcher({
      owners: async () => [OWNER],
      timeZoneOf: async () => LA,
      dueToday: async () => ({ water: plants("Fern"), checkIns: [] }),
      log,
      pushSender: { sendToOwner: async () => Promise.reject(new Error("database unavailable")) },
      now: () => PST_0830,
    });
    await expect(dispatcher.dispatch()).rejects.toThrow("database unavailable");
    expect(log.claimed.size).toBe(0);
  });

  describe("send window", () => {
    const due: DueToday = { water: plants("Fern"), checkIns: [] };

    it("waits until 8:30 local", async () => {
      const { dispatcher, push } = setup({ due, now: new Date("2026-01-07T16:15:00Z") }); // 8:15 PST
      expect(await dispatcher.dispatch()).toEqual([{ ownerId: OWNER, status: "outside-window", localTime: "08:15" }]);
      expect(push.delivered).toEqual([]);
    });

    it("doesn't start a late reminder after 11:00 local", async () => {
      const { dispatcher } = setup({ due, now: new Date("2026-01-07T19:00:00Z") }); // 11:00 PST
      expect((await dispatcher.dispatch())[0].status).toBe("outside-window");
    });

    it("sends at 8:30 local in daylight time too", async () => {
      // 15:30 UTC is 8:30 PDT in July but 7:30 PST in January.
      expect((await setup({ due, now: new Date("2026-07-08T15:30:00Z") }).dispatcher.dispatch())[0].status).toBe("sent");
      expect((await setup({ due, now: new Date("2026-01-07T15:30:00Z") }).dispatcher.dispatch())[0].status).toBe("outside-window");
    });

    it("follows the owner's timezone setting", async () => {
      // 23:30 UTC Jan 6 is 8:30 Jan 7 in Tokyo.
      const [outcome] = await setup({ due, now: new Date("2026-01-06T23:30:00Z"), timeZone: "Asia/Tokyo" }).dispatcher.dispatch();
      expect(outcome).toMatchObject({ status: "sent", today: "2026-01-07" });
    });
  });
});

describe("reminderNotification", () => {
  it("names every Plant in the order given", () => {
    expect(reminderNotification({ water: plants("A", "B", "C"), checkIns: plants("B") })).toEqual({
      title: "Water 3 Plants",
      body: "A, B, C. Check-in due: B.",
      url: "/",
      tag: "daily-reminder",
    });
  });
});
