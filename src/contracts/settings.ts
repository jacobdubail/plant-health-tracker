import { z } from "zod";
import { canonicalTimeZone } from "@/domain/time-zone";

/** 0 = Sunday … 6 = Saturday. */
const weekdaySchema = z.int().min(0).max(6);

/** At least one Watering Day, no repeats; stored sorted. */
export const wateringWeekdaysSchema = z
  .array(weekdaySchema)
  .min(1, "Pick at least one Watering Day")
  .max(7)
  .refine((days) => new Set(days).size === days.length, "Each weekday at most once")
  .transform((days) => [...days].sort((a, b) => a - b));

/** An IANA name the runtime knows, stored in canonical form. */
export const timeZoneSchema = z.string().transform((value, ctx) => {
  const canonical = canonicalTimeZone(value);
  if (canonical === null) {
    ctx.addIssue({ code: "custom", message: `Unknown timezone: ${value}` });
    return z.NEVER;
  }
  return canonical;
});

/** `PUT /api/settings`: both fields, replaced together. */
export const updateWateringSettingsRequestSchema = z.object({
  wateringWeekdays: wateringWeekdaysSchema,
  timezone: timeZoneSchema,
});
export type UpdateWateringSettingsRequest = z.input<typeof updateWateringSettingsRequestSchema>;

/** `GET /api/settings` and the 200 from `PUT`. */
export const wateringSettingsResponseSchema = z.object({
  wateringWeekdays: z.array(weekdaySchema),
  timezone: z.string(),
});
export type WateringSettingsResponse = z.infer<typeof wateringSettingsResponseSchema>;
