import { upload } from "@vercel/blob/client";
import { PHOTO_VARIANT_CONTENT_TYPES, variantPathname, type PhotoVariantFormat } from "./photo-variants";
import { encodePhoto } from "./resize-image";

export interface UploadedPhoto {
  /** The 2048px original, for previews. */
  photo: Blob;
  pathname: string;
  /** Format of the uploaded copies; null when any copy failed, so views use the original. */
  variants: PhotoVariantFormat | null;
}

/**
 * Resizes a picked photo and uploads it straight to private Blob under the owner's prefix,
 * then its resized copies next to it. `onProgress` gets a short message per stage.
 */
export async function uploadPhoto(
  file: File,
  photoPrefix: string,
  onProgress: (message: string) => void = () => {},
): Promise<UploadedPhoto> {
  onProgress("Preparing photo…");
  const { original, variants, format } = await encodePhoto(file);
  onProgress("Uploading…");
  const blob = await upload(`${photoPrefix}${crypto.randomUUID()}.jpg`, original, {
    access: "private",
    handleUploadUrl: "/api/uploads",
    contentType: "image/jpeg",
  });
  const copies = await Promise.allSettled(
    variants.map((v) =>
      upload(variantPathname(blob.pathname, v.width, format), v.blob, {
        access: "private",
        handleUploadUrl: "/api/uploads",
        contentType: PHOTO_VARIANT_CONTENT_TYPES[format],
      }),
    ),
  );
  const uploaded = copies.every((c) => c.status === "fulfilled");
  if (!uploaded) console.warn("Resized photo upload failed; the original stands in", copies);
  return { photo: original, pathname: blob.pathname, variants: uploaded ? format : null };
}
