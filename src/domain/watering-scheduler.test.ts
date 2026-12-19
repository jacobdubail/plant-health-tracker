import { describe, expect, it } from "vitest";
import {
  nextWateringDayOnOrAfter,
  schedule,
  type SchedulerPlant,
  type ScheduleInput,
} from "./watering-scheduler";

// January 2026: Sun 4, Wed 7, Sun 11, Wed 14, Sun 18, Wed 21.
const SUN_WED = [0, 3];
const TZ = "America/Los_Angeles";
/** 8:30am Pacific (PST, UTC-8) on the given January 2026 date. */
const morningOf = (date: string) => new Date(`${date}T16:30:00Z`);

function plant(overrides: Partial<SchedulerPlant> & Pick<SchedulerPlant, "lastWateredOn">): SchedulerPlant {
  return { id: "p1", intervalDays: 7, toleranceDays: 2, lastCheckInOn: "2026-01-01", ...overrides };
}

function run(plants: SchedulerPlant[], overrides: Partial<ScheduleInput> = {}) {
  return schedule({
    plants,
    wateringWeekdays: SUN_WED,
    timeZone: TZ,
    now: morningOf("2026-01-05"),
    ...overrides,
  });
}

const only = (result: ReturnType<typeof run>) => result.plants[0];

describe("snapping onto Watering Days", () => {
  it("keeps the ideal date when it is already a Watering Day", () => {
    const p = only(run([plant({ lastWateredOn: "2026-01-04" })]));
    expect(p).toMatchObject({ idealDueOn: "2026-01-11", dueOn: "2026-01-11", offDay: false });
  });

  it("snaps to the nearest Watering Day inside the tolerance window", () => {
    // Ideal Sat Jan 10; window Thu 8 – Mon 12; Sun 11 is one day away.
    const p = only(run([plant({ lastWateredOn: "2026-01-03", intervalDays: 7 })]));
    expect(p).toMatchObject({ idealDueOn: "2026-01-10", dueOn: "2026-01-11", offDay: false });
  });

  it("prefers the earlier Watering Day on a tie", () => {
    // Ideal Fri Jan 9; Wed 7 and Sun 11 are both two days away.
    const p = only(run([plant({ lastWateredOn: "2026-01-02" })]));
    expect(p).toMatchObject({ idealDueOn: "2026-01-09", dueOn: "2026-01-07" });
  });

  it("flags a Plant whose window misses every Watering Day and keeps its ideal date", () => {
    // Ideal Thu Jan 8 with zero tolerance.
    const result = run([plant({ lastWateredOn: "2026-01-05", intervalDays: 3, toleranceDays: 0 })]);
    expect(only(result)).toMatchObject({ idealDueOn: "2026-01-08", dueOn: "2026-01-08", offDay: true });
    expect(result.offDay).toEqual(["p1"]);
  });

  it("never snaps onto or before the day the Plant was last watered", () => {
    // Ideal Fri Jan 9 ± 3 would reach back to Wed Jan 7, the Watering itself.
    const p = only(run([plant({ lastWateredOn: "2026-01-07", intervalDays: 2, toleranceDays: 3 })]));
    expect(p.dueOn).toBe("2026-01-11");
  });

  it("counts from the actual (late) Watering, not the original rhythm", () => {
    // Watered Tue Jan 13 instead of Sun 11: ideal Tue 20, nearest Watering Day Wed 21.
    const p = only(run([plant({ lastWateredOn: "2026-01-13" })]));
    expect(p).toMatchObject({ idealDueOn: "2026-01-20", dueOn: "2026-01-21" });
  });

  it("handles a short 3-day interval", () => {
    const p = only(run([plant({ lastWateredOn: "2026-01-04", intervalDays: 3, toleranceDays: 1 })]));
    expect(p).toMatchObject({ idealDueOn: "2026-01-07", dueOn: "2026-01-07", offDay: false });
  });

  it("handles a long 14+ day interval", () => {
    // Ideal Tue Jan 20 ± 3: Sun 18 is two days away, Wed 21 is one.
    const p = only(run([plant({ lastWateredOn: "2026-01-04", intervalDays: 16, toleranceDays: 3 })]));
    expect(p).toMatchObject({ idealDueOn: "2026-01-20", dueOn: "2026-01-21" });
  });

  it("follows changed Watering weekdays", () => {
    const p = plant({ lastWateredOn: "2026-01-03", toleranceDays: 1 }); // ideal Sat Jan 10
    expect(only(run([p])).dueOn).toBe("2026-01-11");
    expect(only(run([p], { wateringWeekdays: [6] })).dueOn).toBe("2026-01-10");
    expect(only(run([p], { wateringWeekdays: [2] }))).toMatchObject({ dueOn: "2026-01-10", offDay: true });
  });

  it("flags every Plant when there are no Watering weekdays", () => {
    const result = run([plant({ lastWateredOn: "2026-01-04" })], { wateringWeekdays: [] });
    expect(only(result)).toMatchObject({ dueOn: "2026-01-11", offDay: true });
  });
});

describe("due and overdue lists", () => {
  const plants = [
    plant({ id: "due", lastWateredOn: "2026-01-04" }), // due Sun Jan 11
    plant({ id: "overdue", lastWateredOn: "2025-12-31" }), // due Wed Jan 7
    plant({ id: "later", lastWateredOn: "2026-01-07" }), // due Wed Jan 14
  ];

  it("lists Plants due today and overdue Plants separately", () => {
    const result = run(plants, { now: morningOf("2026-01-11") });
    expect(result.today).toBe("2026-01-11");
    expect(result.dueToday).toEqual(["due"]);
    expect(result.overdue).toEqual(["overdue"]);
  });

  it("orders overdue Plants most overdue first", () => {
    const result = run(
      [plant({ id: "a", lastWateredOn: "2026-01-04" }), plant({ id: "b", lastWateredOn: "2025-12-31" })],
      { now: morningOf("2026-01-14") },
    );
    expect(result.overdue).toEqual(["b", "a"]);
  });

  it("returns empty lists when nothing is due", () => {
    const result = run(plants, { now: morningOf("2026-01-05") });
    expect(result.dueToday).toEqual([]);
    expect(result.overdue).toEqual([]);
  });
});

describe("timezone boundaries", () => {
  const due = [plant({ lastWateredOn: "2026-01-04" })]; // due Sun Jan 11

  it("uses the owner's date just before midnight Pacific", () => {
    // 07:59Z on Jan 11 is 23:59 on Sat Jan 10 in Los Angeles.
    const result = run(due, { now: new Date("2026-01-11T07:59:00Z") });
    expect(result.today).toBe("2026-01-10");
    expect(result.dueToday).toEqual([]);
  });

  it("rolls over at midnight Pacific, not UTC", () => {
    const result = run(due, { now: new Date("2026-01-11T08:00:00Z") });
    expect(result.today).toBe("2026-01-11");
    expect(result.dueToday).toEqual(["p1"]);
  });

  it("stays on the right date across the DST change", () => {
    // DST starts Sun Mar 8, 2026; 06:59Z on Mar 9 is 23:59 PDT on Mar 8.
    expect(run([], { now: new Date("2026-03-09T06:59:00Z") }).today).toBe("2026-03-08");
    expect(run([], { now: new Date("2026-03-09T07:00:00Z") }).today).toBe("2026-03-09");
  });

  it("follows a different owner timezone", () => {
    const result = run(due, { now: new Date("2026-01-11T07:59:00Z"), timeZone: "America/New_York" });
    expect(result.today).toBe("2026-01-11");
  });
});

describe("Check-in Reminders", () => {
  it("lands on the first Watering Day on or after 30 days since the last Check-in", () => {
    // Dec 10 + 30 = Fri Jan 9, so the reminder goes out Sun Jan 11.
    const p = plant({ lastWateredOn: "2026-01-04", lastCheckInOn: "2025-12-10" });
    expect(only(run([p])).checkInReminderOn).toBe("2026-01-11");
    expect(run([p], { now: morningOf("2026-01-09") }).checkInRemindersDue).toEqual([]);
    expect(run([p], { now: morningOf("2026-01-11") }).checkInRemindersDue).toEqual(["p1"]);
  });

  it("is due on a Watering Day exactly 30 days after the last Check-in", () => {
    const p = plant({ lastWateredOn: "2026-01-04", lastCheckInOn: "2025-12-08" }); // +30 = Wed Jan 7
    expect(run([p], { now: morningOf("2026-01-07") }).checkInRemindersDue).toEqual(["p1"]);
  });

  it("is not due at 29 days", () => {
    const p = plant({ lastWateredOn: "2026-01-04", lastCheckInOn: "2025-12-09" }); // +30 = Thu Jan 8
    expect(run([p], { now: morningOf("2026-01-07") }).checkInRemindersDue).toEqual([]);
  });

  it("repeats on later Watering Days until a new Check-in, but not on other days", () => {
    const p = plant({ lastWateredOn: "2026-01-04", lastCheckInOn: "2025-12-10" });
    expect(run([p], { now: morningOf("2026-01-12") }).checkInRemindersDue).toEqual([]);
    expect(run([p], { now: morningOf("2026-01-14") }).checkInRemindersDue).toEqual(["p1"]);
  });

  it("asks for a Check-in on the next Watering Day when a Plant has none", () => {
    const p = plant({ lastWateredOn: "2026-01-04", lastCheckInOn: null });
    expect(only(run([p], { now: morningOf("2026-01-05") })).checkInReminderOn).toBe("2026-01-07");
  });

  it("never comes due without Watering weekdays", () => {
    const p = plant({ lastWateredOn: "2026-01-04", lastCheckInOn: "2025-11-01" });
    const result = run([p], { wateringWeekdays: [], now: morningOf("2026-01-11") });
    expect(only(result).checkInReminderOn).toBeNull();
    expect(result.checkInRemindersDue).toEqual([]);
  });
});

describe("input validation", () => {
  it("rejects a non-positive interval", () => {
    expect(() => run([plant({ lastWateredOn: "2026-01-04", intervalDays: 0 })])).toThrow(RangeError);
  });

  it("rejects a negative tolerance", () => {
    expect(() => run([plant({ lastWateredOn: "2026-01-04", toleranceDays: -1 })])).toThrow(RangeError);
  });

  it("rejects an out-of-range weekday", () => {
    expect(() => run([], { wateringWeekdays: [7] })).toThrow(RangeError);
  });
});

describe("nextWateringDayOnOrAfter", () => {
  it("returns the same date when it is a Watering Day", () => {
    expect(nextWateringDayOnOrAfter("2026-01-07", SUN_WED)).toBe("2026-01-07");
  });

  it("returns the next Watering Day otherwise", () => {
    expect(nextWateringDayOnOrAfter("2026-01-08", SUN_WED)).toBe("2026-01-11");
  });

  it("returns null without Watering weekdays", () => {
    expect(nextWateringDayOnOrAfter("2026-01-08", [])).toBeNull();
  });
});
