/**
 * Reminder Dispatcher: once a day, at 8:30 in each owner's timezone, sends one push
 * naming the Plants to water and any Check-in Reminders. Dependencies are injected so
 * tests use a fake clock, fake data and a fake Push Sender.
 *
 * The Vercel Schedule fires every 15 minutes in UTC rather than once at 8:30 Pacific,
 * so delivery follows the owner's timezone setting and DST without redeploying. The
 * first run inside the send window claims the day; later runs that day do nothing.
 */
import type { PushNotification, SendResult } from "@/contracts/push";
import { localDateIn, localTimeIn, type LocalDate } from "@/domain/local-date";
import type { PushSender } from "../push/push-sender";

/** Earliest local time the reminder goes out. */
export const SEND_FROM = "08:30";
/** No reminder starts after this, so a run delayed by an outage doesn't push in the afternoon. */
export const SEND_UNTIL = "11:00";

export interface DueToday {
  /** Due today and overdue, most overdue first. */
  water: { nickname: string }[];
  checkIns: { nickname: string }[];
}

export interface DispatchLog {
  /** Records that `localDate`'s reminder is going out; false if it already was. */
  claim(ownerId: string, localDate: LocalDate): Promise<boolean>;
  /** Undoes a claim so a later run can retry. */
  release(ownerId: string, localDate: LocalDate): Promise<void>;
}

export interface ReminderDispatcherDeps {
  /** Owners with at least one subscribed device. */
  owners(): Promise<string[]>;
  timeZoneOf(ownerId: string): Promise<string>;
  dueToday(ownerId: string, now: Date): Promise<DueToday>;
  log: DispatchLog;
  pushSender: PushSender;
  now?: () => Date;
}

export type DispatchOutcome =
  | { ownerId: string; status: "outside-window"; localTime: string }
  | { ownerId: string; status: "nothing-due"; today: LocalDate }
  | { ownerId: string; status: "already-sent"; today: LocalDate }
  | { ownerId: string; status: "sent" | "failed"; today: LocalDate; result: SendResult };

export function createReminderDispatcher({ owners, timeZoneOf, dueToday, log, pushSender, now = () => new Date() }: ReminderDispatcherDeps) {
  async function dispatchFor(ownerId: string, at: Date): Promise<DispatchOutcome> {
    const timeZone = await timeZoneOf(ownerId);
    const localTime = localTimeIn(at, timeZone);
    if (localTime < SEND_FROM || localTime >= SEND_UNTIL) return { ownerId, status: "outside-window", localTime };

    const today = localDateIn(at, timeZone);
    const due = await dueToday(ownerId, at);
    // Checked before claiming, so a Plant that becomes due later in the window still gets its reminder.
    if (due.water.length === 0 && due.checkIns.length === 0) return { ownerId, status: "nothing-due", today };

    if (!(await log.claim(ownerId, today))) return { ownerId, status: "already-sent", today };

    let result: SendResult;
    try {
      result = await pushSender.sendToOwner(ownerId, reminderNotification(due));
    } catch (error) {
      await log.release(ownerId, today);
      throw error;
    }
    if (result.sent === 0) {
      // Nothing reached a device (all failed, or every subscription had expired). Free the
      // day so the next run in the window retries, e.g. after the owner re-subscribes.
      await log.release(ownerId, today);
      return { ownerId, status: "failed", today, result };
    }
    return { ownerId, status: "sent", today, result };
  }

  return {
    async dispatch(): Promise<DispatchOutcome[]> {
      const at = now();
      return Promise.all((await owners()).map((ownerId) => dispatchFor(ownerId, at)));
    },
  };
}

export type ReminderDispatcher = ReturnType<typeof createReminderDispatcher>;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const names = (plants: { nickname: string }[]) => plants.map((p) => p.nickname).join(", ");

/** One notification for the day. Tapping it opens the Today view. */
export function reminderNotification({ water, checkIns }: DueToday): PushNotification {
  const lines = [
    water.length > 0 ? `${names(water)}.` : null,
    checkIns.length > 0 ? `Check-in due: ${names(checkIns)}.` : null,
  ].filter((line): line is string => line !== null);

  return {
    title: water.length > 0 ? `Water ${plural(water.length, "Plant")}` : `${plural(checkIns.length, "Check-in")} due`,
    body: lines.join(" "),
    url: "/",
    tag: "daily-reminder",
  };
}
