import { z } from "zod";

/** Wire contracts for Health Assessments, Care Plans and Recommendations. */
export const HEALTH_STATUSES = ["thriving", "ok", "struggling", "critical"] as const;
export const healthStatusSchema = z.enum(HEALTH_STATUSES);
export type HealthStatus = z.infer<typeof healthStatusSchema>;

export const healthIssueSchema = z.object({ title: z.string(), detail: z.string() });
export type HealthIssue = z.infer<typeof healthIssueSchema>;

export const healthAssessmentSchema = z.object({
  status: healthStatusSchema,
  summary: z.string(),
  issues: z.array(healthIssueSchema),
  /** How the Plant changed since the previous Check-in; null on the first one. */
  comparison: z.string().nullable(),
});
export type HealthAssessmentView = z.infer<typeof healthAssessmentSchema>;

export const carePlanSchema = z.object({
  intervalDays: z.int().min(1),
  toleranceDays: z.int().min(0),
  rationale: z.string(),
});
export type CarePlan = z.infer<typeof carePlanSchema>;

export const RECOMMENDATION_STATUSES = ["open", "done", "dismissed"] as const;

/** A note a later Health Assessment added to an open Recommendation. */
export const recommendationNoteSchema = z.object({
  checkInId: z.uuid(),
  note: z.string(),
  at: z.iso.datetime(),
});
export type RecommendationNoteView = z.infer<typeof recommendationNoteSchema>;

export const recommendationSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  detail: z.string(),
  status: z.enum(RECOMMENDATION_STATUSES),
  /** A Health Assessment thinks it's resolved. It stays open until the owner acts. */
  looksResolved: z.boolean(),
  /** Oldest first. */
  notes: z.array(recommendationNoteSchema),
});
export type RecommendationView = z.infer<typeof recommendationSchema>;

/** Why a Check-in photo was turned away; nothing is saved and the owner retakes it. */
export const photoRejectionSchema = z.object({
  error: z.literal("photo-rejected"),
  verdict: z.enum(["unusable", "wrong_plant"]),
  reason: z.string(),
});
export type PhotoRejection = z.infer<typeof photoRejectionSchema>;
