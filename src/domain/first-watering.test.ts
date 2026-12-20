import { describe, expect, it } from "vitest";
import { firstWatering, type LastWateredAnswer } from "./first-watering";
import { planWatering } from "./plant-schedules";

// December 2026: Wed 16, Sat 19, Sun 20, Wed 23, Sun 27, Wed 30.
const TODAY = "2026-12-19";
const settings = { wateringWeekdays: [0, 3], timeZone: "America/Los_Angeles" };
const now = new Date("2026-12-19T18:00:00Z"); // 10am Pacific

/** The first due date for a new Plant watered every 7 days ± 2. */
function firstDueOn(answer: LastWateredAnswer, carePlan = { intervalDays: 7, toleranceDays: 2 }) {
  const first = firstWatering(answer, TODAY, settings.wateringWeekdays);
  const plan = planWatering(
    [
      {
        id: "p",
        createdAt: now,
        carePlan,
        lastWateredOn: first.kind === "watered" ? first.wateredOn : null,
        firstDueOn: first.kind === "unknown" ? first.dueOn : null,
        lastCheckInAt: now,
      },
    ],
    settings,
    now,
  );
  return { first, due: plan.byPlant.get("p")!, plan };
}

describe("firstWatering", () => {
  it("today: seeds a Watering today; due a week out, snapped to a Watering Day", () => {
    const { first, due } = firstDueOn("today");
    expect(first).toEqual({ kind: "watered", wateredOn: "2026-12-19" });
    expect(due).toMatchObject({ idealDueOn: "2026-12-26", dueOn: "2026-12-27", lastWateredAssumed: false });
  });

  it("2–3 days ago: seeds a Watering 3 days ago", () => {
    const { first, due } = firstDueOn("few-days-ago");
    expect(first).toEqual({ kind: "watered", wateredOn: "2026-12-16" });
    expect(due).toMatchObject({ idealDueOn: "2026-12-23", dueOn: "2026-12-23" });
  });

  it("a week or more: seeds a Watering 7 days ago, so a weekly Plant is due on the next Watering Day", () => {
    const { first, due } = firstDueOn("week-or-more");
    expect(first).toEqual({ kind: "watered", wateredOn: "2026-12-12" });
    // Ideal Sat Dec 19 snaps to Sun Dec 20, inside its ±2 window.
    expect(due).toMatchObject({ idealDueOn: "2026-12-19", dueOn: "2026-12-20" });
  });

  it("a week or more: a Plant on a shorter interval is overdue straight away", () => {
    const { plan } = firstDueOn("week-or-more", { intervalDays: 4, toleranceDays: 0 });
    expect(plan.overdue).toEqual(["p"]);
  });

  it("not sure: seeds nothing and is due on the next Watering Day", () => {
    const { first, due, plan } = firstDueOn("not-sure");
    expect(first).toEqual({ kind: "unknown", dueOn: "2026-12-20" });
    expect(due).toMatchObject({ dueOn: "2026-12-20", offDay: false, lastWateredAssumed: true });
    expect(plan.dueToday).toEqual([]);
  });

  it("not sure: stays on that Watering Day whatever the interval", () => {
    expect(firstDueOn("not-sure", { intervalDays: 21, toleranceDays: 0 }).due.dueOn).toBe("2026-12-20");
    expect(firstDueOn("not-sure", { intervalDays: 1, toleranceDays: 0 }).due.dueOn).toBe("2026-12-20");
  });

  it("not sure on a Watering Day: due today", () => {
    expect(firstWatering("not-sure", "2026-12-20", [0, 3])).toEqual({ kind: "unknown", dueOn: "2026-12-20" });
  });

  it("not sure with no Watering weekdays: due today", () => {
    expect(firstWatering("not-sure", TODAY, [])).toEqual({ kind: "unknown", dueOn: TODAY });
  });
});
