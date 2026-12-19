import { z } from "zod";

/** Wire contracts shared by the web app and a future Expo client. */
export const plantSummarySchema = z.object({
  id: z.uuid(),
  nickname: z.string(),
  archived: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type PlantSummary = z.infer<typeof plantSummarySchema>;

export const listPlantsResponseSchema = z.object({ plants: z.array(plantSummarySchema) });
export type ListPlantsResponse = z.infer<typeof listPlantsResponseSchema>;
