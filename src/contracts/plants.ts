import { z } from "zod";
import { carePlanSchema, healthAssessmentSchema, recommendationSchema } from "./health";
import { speciesCandidateSchema } from "./species";

/** Wire contracts shared by the web app and a future Expo client. */
export const plantSummarySchema = z.object({
  id: z.uuid(),
  nickname: z.string(),
  archived: z.boolean(),
  createdAt: z.iso.datetime(),
  species: z.object({ scientificName: z.string(), commonName: z.string() }),
  /** Short-lived signed link to the latest Check-in photo. */
  photoUrl: z.url().nullable(),
});
export type PlantSummary = z.infer<typeof plantSummarySchema>;

export const listPlantsResponseSchema = z.object({ plants: z.array(plantSummarySchema) });
export type ListPlantsResponse = z.infer<typeof listPlantsResponseSchema>;

export const createPlantRequestSchema = z.object({
  /** Defaults to the Species' common name when blank. */
  nickname: z.string().trim().max(80).optional(),
  species: speciesCandidateSchema,
  photoPathname: z.string().min(1),
});
export type CreatePlantRequest = z.infer<typeof createPlantRequestSchema>;

/** 201 when the first Check-in is accepted; a rejected photo answers 422 with `PhotoRejection`. */
export const createPlantResponseSchema = z.object({
  plant: plantSummarySchema,
  firstCheckIn: z.object({
    id: z.uuid(),
    assessment: healthAssessmentSchema,
    carePlan: carePlanSchema,
    recommendations: z.array(recommendationSchema),
  }),
});
export type CreatePlantResponse = z.infer<typeof createPlantResponseSchema>;
