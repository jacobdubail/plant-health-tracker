import { z } from "zod";
import { recommendationSchema } from "./health";

/** Wire contracts for acting on Recommendations and writing Care Notes. */
export const CARE_NOTE_MAX_LENGTH = 2000;
const careNoteBody = z.string().trim().max(CARE_NOTE_MAX_LENGTH);

export const careNoteSchema = z.object({
  id: z.uuid(),
  body: z.string(),
  createdAt: z.iso.datetime(),
  /** Set when the note was written while marking this Recommendation done. */
  recommendation: z.object({ id: z.uuid(), title: z.string() }).nullable(),
});
export type CareNoteView = z.infer<typeof careNoteSchema>;

/** `GET /api/plants/[plantId]/recommendations`: open ones, oldest first. */
export const openRecommendationsResponseSchema = z.object({ recommendations: z.array(recommendationSchema) });
export type OpenRecommendationsResponse = z.infer<typeof openRecommendationsResponseSchema>;

/** `POST …/recommendations/[recommendationId]/done`. A blank or missing note saves no Care Note. */
export const completeRecommendationRequestSchema = z.object({ note: careNoteBody.optional() });
export type CompleteRecommendationRequest = z.infer<typeof completeRecommendationRequestSchema>;

/** Response to done and dismiss. A Recommendation that isn't open on that Plant answers 404. */
export const closeRecommendationResponseSchema = z.object({
  recommendation: z.object({
    id: z.uuid(),
    title: z.string(),
    status: z.enum(["done", "dismissed"]),
    closedAt: z.iso.datetime(),
  }),
  careNote: careNoteSchema.nullable(),
});
export type CloseRecommendationResponse = z.infer<typeof closeRecommendationResponseSchema>;

/** `POST /api/plants/[plantId]/care-notes`. */
export const createCareNoteRequestSchema = z.object({ body: careNoteBody.min(1) });
export type CreateCareNoteRequest = z.infer<typeof createCareNoteRequestSchema>;

export const createCareNoteResponseSchema = z.object({ careNote: careNoteSchema });
export type CreateCareNoteResponse = z.infer<typeof createCareNoteResponseSchema>;

/** `GET /api/plants/[plantId]/care-notes`: newest first. */
export const careNotesResponseSchema = z.object({ careNotes: z.array(careNoteSchema) });
export type CareNotesResponse = z.infer<typeof careNotesResponseSchema>;
