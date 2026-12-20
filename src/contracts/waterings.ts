import { z } from "zod";
import { localDateSchema, plantSummarySchema, wateringSchema } from "./plants";

/** `POST /api/waterings`: "Watered all due", or any set of Plants, in one call. */
export const logWateringsRequestSchema = z.object({
  plantIds: z.array(z.uuid()).min(1).max(200),
  /** Defaults to today in the owner's timezone; never in the future. */
  wateredOn: localDateSchema.optional(),
});
export type LogWateringsRequest = z.infer<typeof logWateringsRequestSchema>;

/** 201. Any unknown or archived Plant answers 404 and logs nothing. */
export const logWateringsResponseSchema = z.object({
  waterings: z.array(wateringSchema),
  /** The Plants watered, with their recomputed next due dates. */
  plants: z.array(plantSummarySchema),
});
export type LogWateringsResponse = z.infer<typeof logWateringsResponseSchema>;

export const wateringHistoryEntrySchema = z.object({
  id: z.uuid(),
  wateredOn: localDateSchema,
  createdAt: z.iso.datetime(),
});
export type WateringHistoryEntry = z.infer<typeof wateringHistoryEntrySchema>;

/** `GET /api/plants/[plantId]/waterings`: newest first. */
export const wateringHistoryResponseSchema = z.object({ waterings: z.array(wateringHistoryEntrySchema) });
export type WateringHistoryResponse = z.infer<typeof wateringHistoryResponseSchema>;

/** `DELETE /api/plants/[plantId]/waterings/[wateringId]`: the Plant with its next due date recomputed. */
export const undoWateringResponseSchema = z.object({ plant: plantSummarySchema });
export type UndoWateringResponse = z.infer<typeof undoWateringResponseSchema>;
