/**
 * Turns stored facts about Plants into Watering Scheduler input and back. Pure.
 *
 * A Plant with no Watering yet counts its creation date as the last Watering, until the
 * Add Plant last-watered step (#8) records a real one.
 */
import { localDateIn, type LocalDate } from "./local-date";
import { schedule, type PlantSchedule } from "./watering-scheduler";

export interface PlantFacts {
  id: string;
  createdAt: Date;
  /** Current Care Plan; null only for a Plant saved before Care Plans existed. */
  carePlan: { intervalDays: number; toleranceDays: number } | null;
  lastWateredOn: LocalDate | null;
  lastCheckInAt: Date | null;
}

export interface WateringSettings {
  wateringWeekdays: readonly number[];
  timeZone: string;
}

export interface PlantWateringView {
  lastWateredOn: LocalDate;
  /** Set only when there is no recorded Watering and the creation date stands in. */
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
}

export function planWatering(plants: readonly PlantFacts[], settings: WateringSettings, now: Date): PlantSchedules {
  const tz = settings.timeZone;
  const schedulable = plants.flatMap((p) =>
    p.carePlan
      ? [
          {
            facts: p,
            input: {
              id: p.id,
              intervalDays: p.carePlan.intervalDays,
              toleranceDays: p.carePlan.toleranceDays,
              lastWateredOn: p.lastWateredOn ?? localDateIn(p.createdAt, tz),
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

  return { today: result.today, byPlant, dueToday: result.dueToday, overdue: result.overdue };
}
