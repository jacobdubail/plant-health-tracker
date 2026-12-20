import { describe, expect, it } from "vitest";
import { planWatering, type PlantFacts } from "./plant-schedules";

// January 2026: Sun 4, Wed 7, Sun 11, Wed 14, Sun 18, Wed 21.
const settings = { wateringWeekdays: [0, 3], timeZone: "America/Los_Angeles" };
/** 8:30am Pacific (PST) on a January 2026 date. */
const morningOf = (date: string) => new Date(`${date}T16:30:00Z`);

function facts(overrides: Partial<PlantFacts> = {}): PlantFacts {
  return {
    id: "p1",
    createdAt: morningOf("2026-01-04"),
    carePlan: { intervalDays: 7, toleranceDays: 2 },
    lastWateredOn: null,
    firstDueOn: null,
    lastCheckInAt: morningOf("2026-01-04"),
    ...overrides,
  };
}

describe("planWatering", () => {
  it("counts a never-watered Plant from its creation date", () => {
    const plan = planWatering([facts()], settings, morningOf("2026-01-05"));
    expect(plan.byPlant.get("p1")).toEqual({
      lastWateredOn: "2026-01-04",
      lastWateredAssumed: true,
      idealDueOn: "2026-01-11",
      dueOn: "2026-01-11",
      offDay: false,
    });
  });

  it("uses the creation date in the owner's timezone, not UTC", () => {
    // 03:00 UTC on Jan 5 is still Jan 4 in Los Angeles.
    const plan = planWatering([facts({ createdAt: new Date("2026-01-05T03:00:00Z") })], settings, morningOf("2026-01-05"));
    expect(plan.byPlant.get("p1")?.lastWateredOn).toBe("2026-01-04");
  });

  it("counts from the most recent Watering once one is logged", () => {
    const plan = planWatering([facts({ lastWateredOn: "2026-01-07" })], settings, morningOf("2026-01-08"));
    expect(plan.byPlant.get("p1")).toMatchObject({ lastWateredAssumed: false, idealDueOn: "2026-01-14", dueOn: "2026-01-14" });
  });

  it("lists Plants due today and overdue", () => {
    const plan = planWatering(
      [
        facts({ id: "due", lastWateredOn: "2026-01-04" }),
        facts({ id: "late", lastWateredOn: "2025-12-28" }),
        facts({ id: "later", lastWateredOn: "2026-01-10" }),
      ],
      settings,
      morningOf("2026-01-11"),
    );
    expect(plan.today).toBe("2026-01-11");
    expect(plan.dueToday).toEqual(["due"]);
    expect(plan.overdue).toEqual(["late"]);
  });

  it("flags a Plant whose window misses every Watering Day", () => {
    // Ideal Fri Jan 9 with no tolerance; Fridays aren't Watering Days.
    const plan = planWatering(
      [facts({ lastWateredOn: "2026-01-06", carePlan: { intervalDays: 3, toleranceDays: 0 } })],
      settings,
      morningOf("2026-01-07"),
    );
    expect(plan.byPlant.get("p1")).toMatchObject({ dueOn: "2026-01-09", offDay: true });
  });

  it("re-snaps to new Watering Days when the weekdays change", () => {
    // Ideal Wed Jan 14, tolerance 2. Sun/Wed keeps it; Mon/Fri pulls it to Mon Jan 12 (earlier side wins the tie).
    const plant = facts({ lastWateredOn: "2026-01-07" });
    const now = morningOf("2026-01-08");
    expect(planWatering([plant], settings, now).byPlant.get("p1")?.dueOn).toBe("2026-01-14");
    expect(planWatering([plant], { ...settings, wateringWeekdays: [1, 5] }, now).byPlant.get("p1")).toMatchObject({
      idealDueOn: "2026-01-14",
      dueOn: "2026-01-12",
      offDay: false,
    });
  });

  it("moves today, not stored dates, when the timezone changes", () => {
    // 05:00 UTC Jan 12 is still Jan 11 in Los Angeles but already Jan 12 in Tokyo.
    const plant = facts({ lastWateredOn: "2026-01-04" });
    const now = new Date("2026-01-12T05:00:00Z");
    const la = planWatering([plant], settings, now);
    const tokyo = planWatering([plant], { ...settings, timeZone: "Asia/Tokyo" }, now);
    expect([la.today, la.dueToday]).toEqual(["2026-01-11", ["p1"]]);
    expect([tokyo.today, tokyo.overdue]).toEqual(["2026-01-12", ["p1"]]);
    expect(tokyo.byPlant.get("p1")?.dueOn).toBe("2026-01-11");
  });

  it("leaves an Archived Plant out of every schedule and reminder, however overdue", () => {
    const overdue = { lastWateredOn: "2025-12-01", lastCheckInAt: morningOf("2025-10-01") } as const;
    const plan = planWatering(
      [facts({ id: "dead", archived: true, ...overdue }), facts({ id: "alive", ...overdue })],
      settings,
      morningOf("2026-01-07"),
    );
    expect(plan.byPlant.has("dead")).toBe(false);
    expect([...plan.dueToday, ...plan.overdue, ...plan.checkInRemindersDue]).not.toContain("dead");
    expect(plan.overdue).toContain("alive");
    expect(plan.checkInRemindersDue).toContain("alive");
  });

  it("leaves out Plants without a Care Plan", () => {
    const plan = planWatering([facts({ carePlan: null })], settings, morningOf("2026-01-05"));
    expect(plan.byPlant.size).toBe(0);
  });
});
