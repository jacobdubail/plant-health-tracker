import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "../db/client";
import { pushSubscriptions, reminderDispatches } from "../db/schema";
import { getOwnerSettings } from "../owner-settings";
import { loadPlants } from "../plants";
import { pushSender } from "../push";
import { createReminderDispatcher, type DispatchLog, type ReminderDispatcher } from "./reminder-dispatcher";

const log: DispatchLog = {
  async claim(ownerId, localDate) {
    // The primary key makes this an atomic claim, even if two runs overlap.
    const inserted = await db
      .insert(reminderDispatches)
      .values({ ownerId, localDate })
      .onConflictDoNothing()
      .returning({ ownerId: reminderDispatches.ownerId });
    return inserted.length > 0;
  },
  async release(ownerId, localDate) {
    await db
      .delete(reminderDispatches)
      .where(and(eq(reminderDispatches.ownerId, ownerId), eq(reminderDispatches.localDate, localDate)));
  },
};

export function reminderDispatcher(): ReminderDispatcher {
  return createReminderDispatcher({
    async owners() {
      const rows = await db.selectDistinct({ ownerId: pushSubscriptions.ownerId }).from(pushSubscriptions);
      return rows.map((r) => r.ownerId);
    },
    timeZoneOf: async (ownerId) => (await getOwnerSettings(ownerId)).timezone,
    async dueToday(ownerId, now) {
      const { overdue, dueToday, checkInRemindersDue } = await loadPlants(ownerId, { now, photos: false });
      return { water: [...overdue, ...dueToday], checkIns: checkInRemindersDue };
    },
    log,
    pushSender: pushSender(),
  });
}
