import { z } from "zod";
import { carePlanSchema, healthAssessmentSchema, recommendationSchema } from "./health";
import { plantSummarySchema } from "./plants";

/** `POST /api/plants/[plantId]/check-ins`: a photo already uploaded under the owner's prefix. */
export const createCheckInRequestSchema = z.object({ photoPathname: z.string().min(1) });
export type CreateCheckInRequest = z.infer<typeof createCheckInRequestSchema>;

/** 201 when the photo is accepted; a rejected photo answers 422 with `PhotoRejection`. */
export const createCheckInResponseSchema = z.object({
  checkIn: z.object({ id: z.uuid(), takenAt: z.iso.datetime() }),
  assessment: healthAssessmentSchema,
  /** The new Care Plan when the Assessment revised it; null when it stays as it was. */
  carePlanRevision: carePlanSchema.nullable(),
  /** Only Recommendations this Check-in added. */
  recommendations: z.array(recommendationSchema),
  /** Re-planned with any revision, so `watering.dueOn` is already current. */
  plant: plantSummarySchema,
});
export type CreateCheckInResponse = z.infer<typeof createCheckInResponseSchema>;
