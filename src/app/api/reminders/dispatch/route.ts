import { handleSchedule } from "@vercel/schedules";
import { reminderDispatcher } from "@/server/reminders";

/**
 * Private: the `schedule/v1beta` trigger in vercel.json means only Vercel Schedules can
 * invoke this. Runs every 15 minutes; the Dispatcher decides whether it's 8:30 locally.
 */
export const POST = handleSchedule(async ({ executionId, scheduledAt }) => {
  const outcomes = await reminderDispatcher().dispatch();
  console.log(JSON.stringify({ event: "reminder-dispatch", executionId, scheduledAt, outcomes }));
});
