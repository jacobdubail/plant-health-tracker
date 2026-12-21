import { PHOTO_VARIANT_WIDTHS, type PhotoVariantFormat } from "./photo-variants";

const MAX_EDGE_PX = 2048;
const JPEG_QUALITY = 0.85;
const WEBP_QUALITY = 0.8;

export interface EncodedPhoto {
  /** Longest edge at most 2048px, JPEG: what the Health Assessor and Pl@ntNet read. */
  original: Blob;
  /** `large` and `thumb` copies, all in `format`. */
  variants: { width: number; blob: Blob }[];
  format: PhotoVariantFormat;
}

/**
 * Decodes a photo once on the device and encodes the original plus each resized copy from
 * the same bitmap. EXIF orientation is applied, then dropped. Copies are WebP where the
 * browser can encode it, JPEG otherwise.
 */
export async function encodePhoto(file: Blob): Promise<EncodedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const original = await encode(bitmap, MAX_EDGE_PX, "image/jpeg", JPEG_QUALITY);
    // A browser that can't encode WebP hands back PNG; it then gets JPEG copies.
    const probe = await encode(bitmap, PHOTO_VARIANT_WIDTHS.large, "image/webp", WEBP_QUALITY);
    const format: PhotoVariantFormat = probe.type === "image/webp" ? "webp" : "jpg";
    const variants = await Promise.all(
      Object.values(PHOTO_VARIANT_WIDTHS).map(async (width) => ({
        width,
        blob:
          format === "webp"
            ? width === PHOTO_VARIANT_WIDTHS.large
              ? probe
              : await encode(bitmap, width, "image/webp", WEBP_QUALITY)
            : await encode(bitmap, width, "image/jpeg", JPEG_QUALITY),
      })),
    );
    return { original, variants, format };
  } finally {
    bitmap.close();
  }
}

function encode(bitmap: ImageBitmap, maxEdge: number, type: string, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not encode photo"))), type, quality),
  );
}
