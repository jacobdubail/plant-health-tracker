/**
 * Turns stored facts about Plants into Watering Scheduler input and back. Pure.
 *
 * A Plant with no Watering yet is due on its `firstDueOn` (the owner wasn't sure when it
 * was last watered). Without one, as for Plants added before #8, it counts from its
 * creation date.
 */
import { addDays, localDateIn, type LocalDate } from "./local-date";
import { schedule, type PlantSchedule } from "./watering-scheduler";

export interface PlantFacts {
  id: string;
  createdAt: Date;
  /** Current Care Plan; null only for a Plant saved before Care Plans existed. */
  carePlan: { intervalDays: number; toleranceDays: number } | null;
  lastWateredOn: LocalDate | null;
  /** Due date to use until the first Watering; null to count from the creation date. */
  firstDueOn: LocalDate | null;
  lastCheckInAt: Date | null;
  /** An Archived Plant leaves every schedule and reminder. */
  archived?: boolean;
}

export interface WateringSettings {
  wateringWeekdays: readonly number[];
  timeZone: string;
}

export interface PlantWateringView {
  lastWateredOn: LocalDate;
  /** Set only when there is no recorded Watering and a stand-in date is used. */
  lastWateredAssumed: boolean;
  idealDueOn: LocalDate;
  dueOn: LocalDate;
  offDay: boolean;
}

export interface PlantSchedules {
  today: LocalDate;
  byPlant: Map<string, PlantWateringView>;
  dueToday: string[];
  /** Most overdue first. */
  overdue: string[];
  /** Plants whose Check-in Reminder is due; only ever non-empty on a Watering Day. */
  checkInRemindersDue: string[];
}

export function planWatering(plants: readonly PlantFacts[], settings: WateringSettings, now: Date): PlantSchedules {
  const tz = settings.timeZone;
  const schedulable = plants.flatMap((p) =>
    p.carePlan && !p.archived
      ? [
          {
            facts: p,
            input: {
              id: p.id,
              intervalDays: p.carePlan.intervalDays,
              toleranceDays: p.carePlan.toleranceDays,
              lastWateredOn: p.lastWateredOn ?? assumedLastWatering(p, p.carePlan.intervalDays, tz),
              lastCheckInOn: p.lastCheckInAt ? localDateIn(p.lastCheckInAt, tz) : null,
            },
          },
        ]
      : [],
  );

  const result = schedule({
    plants: schedulable.map((s) => s.input),
    wateringWeekdays: settings.wateringWeekdays,
    timeZone: tz,
    now,
  });

  const byId = new Map<string, PlantSchedule>(result.plants.map((p) => [p.plantId, p]));
  const byPlant = new Map<string, PlantWateringView>();
  for (const { facts, input } of schedulable) {
    const s = byId.get(facts.id)!;
    byPlant.set(facts.id, {
      lastWateredOn: input.lastWateredOn,
      lastWateredAssumed: facts.lastWateredOn === null,
      idealDueOn: s.idealDueOn,
      dueOn: s.dueOn,
      offDay: s.offDay,
    });
  }

  return {
    today: result.today,
    byPlant,
    dueToday: result.dueToday,
    overdue: result.overdue,
    checkInRemindersDue: result.checkInRemindersDue,
  };
}

/**
 * With a `firstDueOn` (a Watering Day), backdate by one interval so the ideal due date
 * lands exactly on it and snapping keeps it there.
 */
function assumedLastWatering(p: PlantFacts, intervalDays: number, tz: string): LocalDate {
  return p.firstDueOn ? addDays(p.firstDueOn, -intervalDays) : localDateIn(p.createdAt, tz);
}
