import { daysBetween, type LocalDate } from "@/domain/local-date";

/** "Today", "Tomorrow", "Sun, Jan 11", or "2 days overdue", relative to the owner's today. */
export function dueLabel(dueOn: LocalDate, today: LocalDate): string {
  const days = daysBetween(today, dueOn);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"} overdue`;
  return formatDay(dueOn);
}

/** "Sun, Jan 11" for a calendar date, independent of the device's timezone. */
export function formatDay(date: LocalDate): string {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
