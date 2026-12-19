/**
 * Watering Scheduler: pure, no I/O. See ADR 0001.
 *
 * A Plant's ideal due date is its last Watering plus its interval. It snaps to the
 * nearest Watering Day inside [ideal − tolerance, ideal + tolerance] (never on or
 * before the last Watering), preferring the earlier day on a tie. If none fits, it
 * keeps the ideal date and is flagged as an off-day Plant.
 *
 * Snapping ignores today, so a Plant's due date doesn't drift as days pass; a missed
 * Watering Day simply shows the Plant as overdue.
 */
import { addDays, daysBetween, localDateIn, weekdayOf, type LocalDate } from "./local-date";

export const CHECK_IN_REMINDER_AFTER_DAYS = 30;

export interface SchedulerPlant {
  id: string;
  intervalDays: number;
  toleranceDays: number;
  lastWateredOn: LocalDate;
  /** Null only for a Plant that has never had a Check-in. */
  lastCheckInOn: LocalDate | null;
}

export interface ScheduleInput {
  plants: readonly SchedulerPlant[];
  /** 0 = Sunday … 6 = Saturday. */
  wateringWeekdays: readonly number[];
  timeZone: string;
  now: Date;
}

export interface PlantSchedule {
  plantId: string;
  idealDueOn: LocalDate;
  /** The Watering Day it snapped to, or the ideal date when `offDay`. */
  dueOn: LocalDate;
  offDay: boolean;
  /** First Watering Day the Check-in Reminder is delivered on; null without Watering weekdays. */
  checkInReminderOn: LocalDate | null;
}

export interface ScheduleResult {
  today: LocalDate;
  plants: PlantSchedule[];
  dueToday: string[];
  /** Most overdue first. */
  overdue: string[];
  checkInRemindersDue: string[];
  offDay: string[];
}

export function schedule(input: ScheduleInput): ScheduleResult {
  const weekdays = validateWeekdays(input.wateringWeekdays);
  const today = localDateIn(input.now, input.timeZone);
  const todayIsWateringDay = weekdays.has(weekdayOf(today));

  const plants = input.plants.map((p) => schedulePlant(p, weekdays, today));

  return {
    today,
    plants,
    dueToday: plants.filter((p) => p.dueOn === today).map((p) => p.plantId),
    overdue: plants
      .filter((p) => p.dueOn < today)
      .sort((a, b) => (a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0))
      .map((p) => p.plantId),
    checkInRemindersDue: todayIsWateringDay
      ? plants.filter((p) => p.checkInReminderOn !== null && p.checkInReminderOn <= today).map((p) => p.plantId)
      : [],
    offDay: plants.filter((p) => p.offDay).map((p) => p.plantId),
  };
}

/** First Watering Day on or after `from`, or null when there are no Watering weekdays. */
export function nextWateringDayOnOrAfter(from: LocalDate, wateringWeekdays: readonly number[]): LocalDate | null {
  return firstWateringDayFrom(from, validateWeekdays(wateringWeekdays));
}

function schedulePlant(plant: SchedulerPlant, weekdays: ReadonlySet<number>, today: LocalDate): PlantSchedule {
  validatePlant(plant);
  const idealDueOn = addDays(plant.lastWateredOn, plant.intervalDays);
  const snapped = snap(plant, idealDueOn, weekdays);

  const reminderFrom = plant.lastCheckInOn === null ? today : addDays(plant.lastCheckInOn, CHECK_IN_REMINDER_AFTER_DAYS);

  return {
    plantId: plant.id,
    idealDueOn,
    dueOn: snapped ?? idealDueOn,
    offDay: snapped === null,
    checkInReminderOn: firstWateringDayFrom(reminderFrom, weekdays),
  };
}

function snap(plant: SchedulerPlant, ideal: LocalDate, weekdays: ReadonlySet<number>): LocalDate | null {
  const earliest = addDays(plant.lastWateredOn, 1);
  // Walk outward from the ideal date, earlier side first, so ties go to the earlier day.
  for (let distance = 0; distance <= plant.toleranceDays; distance++) {
    const before = addDays(ideal, -distance);
    if (daysBetween(earliest, before) >= 0 && weekdays.has(weekdayOf(before))) return before;
    const after = addDays(ideal, distance);
    if (weekdays.has(weekdayOf(after))) return after;
  }
  return null;
}

function firstWateringDayFrom(from: LocalDate, weekdays: ReadonlySet<number>): LocalDate | null {
  if (weekdays.size === 0) return null;
  for (let offset = 0; offset < 7; offset++) {
    const candidate = addDays(from, offset);
    if (weekdays.has(weekdayOf(candidate))) return candidate;
  }
  return null; // unreachable with a non-empty set of valid weekdays
}

function validateWeekdays(weekdays: readonly number[]): ReadonlySet<number> {
  for (const day of weekdays) {
    if (!Number.isInteger(day) || day < 0 || day > 6) throw new RangeError(`Invalid weekday: ${day}`);
  }
  return new Set(weekdays);
}

function validatePlant(plant: SchedulerPlant): void {
  if (!Number.isInteger(plant.intervalDays) || plant.intervalDays < 1) {
    throw new RangeError(`Plant ${plant.id}: interval must be a whole number of days ≥ 1`);
  }
  if (!Number.isInteger(plant.toleranceDays) || plant.toleranceDays < 0) {
    throw new RangeError(`Plant ${plant.id}: tolerance must be a whole number of days ≥ 0`);
  }
}
