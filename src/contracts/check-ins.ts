import { z } from "zod";
import { carePlanSchema, healthAssessmentSchema, healthStatusSchema, recommendationSchema } from "./health";
import { photoLinksSchema, photoVariantsSchema } from "./photos";
import { plantSummarySchema } from "./plants";

/** `POST /api/plants/[plantId]/check-ins`: a photo already uploaded under the owner's prefix. */
export const createCheckInRequestSchema = z.object({ photoPathname: z.string().min(1), photoVariants: photoVariantsSchema });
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

/** One entry in a Plant's photo timeline, with signed links to its photo at each size. */
export const checkInTimelineEntrySchema = z.object({
  id: z.uuid(),
  takenAt: z.iso.datetime(),
  status: healthStatusSchema,
  photo: photoLinksSchema,
});
export type CheckInTimelineEntry = z.infer<typeof checkInTimelineEntrySchema>;

/** `GET /api/plants/[plantId]/check-ins`: oldest first. */
export const checkInTimelineResponseSchema = z.object({ checkIns: z.array(checkInTimelineEntrySchema) });
export type CheckInTimelineResponse = z.infer<typeof checkInTimelineResponseSchema>;

/** `GET /api/plants/[plantId]/check-ins/[checkInId]`: the Health Assessment as written at the time. */
export const pastCheckInResponseSchema = z.object({
  checkIn: z.object({
    id: z.uuid(),
    takenAt: z.iso.datetime(),
    photo: photoLinksSchema,
    assessment: healthAssessmentSchema,
  }),
});
export type PastCheckInResponse = z.infer<typeof pastCheckInResponseSchema>;
