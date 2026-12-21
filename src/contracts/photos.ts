import { z } from "zod";
import { PHOTO_VARIANT_FORMATS } from "@/lib/photo-variants";

/** Where the Plant sits in the photo, 0–1 from the top-left. */
export const focalPointSchema = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) });

/**
 * Signed links to one photo at each size: `full` (2048px), `large` (1200px), `thumb`
 * (400px). A photo without resized copies links every size to the original. Links stay
 * the same within an hour and expire one to two hours after they are handed out.
 * `focus` is where to crop around; null means centered.
 */
export const photoLinksSchema = z.object({ full: z.url(), large: z.url(), thumb: z.url(), focus: focalPointSchema.nullable() });
export type PhotoLinks = z.infer<typeof photoLinksSchema>;

/** Format of the `large` and `thumb` copies uploaded next to the photo; omit or null for none. */
export const photoVariantsSchema = z.enum(PHOTO_VARIANT_FORMATS).nullable().optional();
