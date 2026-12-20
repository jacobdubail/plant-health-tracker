/**
 * Turns the Add Plant answer to "when did you last water it?" into a starting point
 * for the Watering Scheduler. Pure.
 *
 * Known answers seed a real Watering. A range picks its earlier end, so a forgetful
 * owner sees the Plant due a day early rather than a day late. "Not sure" seeds no
 * Watering; the Plant is due on the next Watering Day instead.
 */
import { addDays, type LocalDate } from "./local-date";
import { nextWateringDayOnOrAfter } from "./watering-scheduler";

export const LAST_WATERED_ANSWERS = ["today", "few-days-ago", "week-or-more", "not-sure"] as const;
export type LastWateredAnswer = (typeof LAST_WATERED_ANSWERS)[number];

const DAYS_AGO: Record<Exclude<LastWateredAnswer, "not-sure">, number> = {
  today: 0,
  "few-days-ago": 3,
  "week-or-more": 7,
};

export type FirstWatering =
  | { kind: "watered"; wateredOn: LocalDate }
  /** Due on `dueOn` until the first Watering is logged. */
  | { kind: "unknown"; dueOn: LocalDate };

export function firstWatering(
  answer: LastWateredAnswer,
  today: LocalDate,
  wateringWeekdays: readonly number[],
): FirstWatering {
  if (answer === "not-sure") {
    return { kind: "unknown", dueOn: nextWateringDayOnOrAfter(today, wateringWeekdays) ?? today };
  }
  return { kind: "watered", wateredOn: addDays(today, -DAYS_AGO[answer]) };
}
