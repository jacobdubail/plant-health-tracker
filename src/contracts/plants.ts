import { z } from "zod";
import { LAST_WATERED_ANSWERS } from "@/domain/first-watering";
import { growingConditionsSchema } from "./growing-conditions";
import { photoLinksSchema, photoVariantsSchema } from "./photos";
import { carePlanSchema, healthAssessmentSchema, healthStatusSchema, recommendationSchema } from "./health";
import { speciesCandidateSchema } from "./species";

/** Calendar date in the owner's timezone. */
export const localDateSchema = z.iso.date();

export const plantWateringSchema = z.object({
  intervalDays: z.int(),
  toleranceDays: z.int(),
  lastWateredOn: localDateSchema,
  /** True when no Watering is logged yet and the Plant's creation date stands in. */
  lastWateredAssumed: z.boolean(),
  idealDueOn: localDateSchema,
  /** The Watering Day it snapped to, or its own date when `offDay`. */
  dueOn: localDateSchema,
  /** Its tolerance window misses every Watering Day. */
  offDay: z.boolean(),
});
export type PlantWatering = z.infer<typeof plantWateringSchema>;

/** Wire contracts shared by the web app and a future Expo client. */
export const plantSummarySchema = z.object({
  id: z.uuid(),
  nickname: z.string(),
  archived: z.boolean(),
  createdAt: z.iso.datetime(),
  species: z.object({ scientificName: z.string(), commonName: z.string() }),
  /** Null until the owner records any. */
  growingConditions: growingConditionsSchema.nullable(),
  /** Signed links to the latest Check-in photo at each size. */
  photo: photoLinksSchema.nullable(),
  /** Status of the latest Health Assessment; null before the first. */
  health: healthStatusSchema.nullable(),
  /** Null only for a Plant without a Care Plan. */
  watering: plantWateringSchema.nullable(),
});
export type PlantSummary = z.infer<typeof plantSummarySchema>;

export const listPlantsResponseSchema = z.object({ plants: z.array(plantSummarySchema) });
export type ListPlantsResponse = z.infer<typeof listPlantsResponseSchema>;

export const createPlantRequestSchema = z.object({
  /** Defaults to the Species' common name when blank. */
  nickname: z.string().trim().max(80).optional(),
  species: speciesCandidateSchema,
  photoPathname: z.string().min(1),
  photoVariants: photoVariantsSchema,
  growingConditions: growingConditionsSchema.optional(),
  /** Seeds the first Watering; "not-sure" makes the Plant due on the next Watering Day. */
  lastWatered: z.enum(LAST_WATERED_ANSWERS),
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

export const todayResponseSchema = z.object({
  today: localDateSchema,
  dueToday: z.array(plantSummarySchema),
  /** Most overdue first. */
  overdue: z.array(plantSummarySchema),
  /** Open Recommendations across all active Plants. */
  openRecommendations: z.int().min(0),
});
export type TodayResponse = z.infer<typeof todayResponseSchema>;

export const logWateringRequestSchema = z.object({
  /** Defaults to today in the owner's timezone; never in the future. */
  wateredOn: localDateSchema.optional(),
});
export type LogWateringRequest = z.infer<typeof logWateringRequestSchema>;

export const wateringSchema = z.object({ id: z.uuid(), plantId: z.uuid(), wateredOn: localDateSchema });
export type Watering = z.infer<typeof wateringSchema>;

export const logWateringResponseSchema = z.object({
  watering: wateringSchema,
  plant: plantSummarySchema,
});
export type LogWateringResponse = z.infer<typeof logWateringResponseSchema>;

/** The facts the owner can edit on a Plant; the next Health Assessment reads them. */
export const plantDetailsSchema = z.object({
  id: z.uuid(),
  nickname: z.string(),
  species: z.object({ scientificName: z.string(), commonNames: z.array(z.string()) }),
  /** Null when none are recorded. */
  growingConditions: growingConditionsSchema.nullable(),
});
export type PlantDetails = z.infer<typeof plantDetailsSchema>;

export const plantDetailsResponseSchema = z.object({ plant: plantDetailsSchema });
export type PlantDetailsResponse = z.infer<typeof plantDetailsResponseSchema>;

/** Only the fields sent change. */
export const updatePlantRequestSchema = z
  .strictObject({
    /** Blank resets it to the Species' common name. */
    nickname: z.string().trim().max(80).optional(),
    species: speciesCandidateSchema.optional(),
    /** Replaces every Growing Condition; `{}` or null clears them. */
    growingConditions: growingConditionsSchema.nullable().optional(),
  })
  .refine((r) => Object.keys(r).length > 0, { error: "Nothing to change" });
export type UpdatePlantRequest = z.infer<typeof updatePlantRequestSchema>;

/** `GET /api/plants?status=archived` lists Archived Plants; the default is active ones. */
export const plantStatusFilterSchema = z.enum(["active", "archived"]).default("active");

/** Archive and unarchive answer with the Plant as it now stands. */
export const plantResponseSchema = z.object({ plant: plantSummarySchema });
export type PlantResponse = z.infer<typeof plantResponseSchema>;

/** Permanent delete: only an Archived Plant, and only with its nickname typed out. */
export const deletePlantRequestSchema = z.strictObject({ confirmNickname: z.string() });
export type DeletePlantRequest = z.infer<typeof deletePlantRequestSchema>;

/** 200. 404 unknown, 409 `not-archived`, 422 `not-confirmed`. */
export const deletePlantResponseSchema = z.object({ id: z.uuid(), photosDeleted: z.int().min(0) });
export type DeletePlantResponse = z.infer<typeof deletePlantResponseSchema>;
