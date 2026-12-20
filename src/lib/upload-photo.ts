import { upload } from "@vercel/blob/client";
import { resizeImage } from "./resize-image";

/**
 * Resizes a picked photo and uploads it straight to private Blob under the owner's prefix.
 * `onProgress` gets a short message per stage.
 */
export async function uploadPhoto(
  file: File,
  photoPrefix: string,
  onProgress: (message: string) => void = () => {},
): Promise<{ photo: Blob; pathname: string }> {
  onProgress("Preparing photo…");
  const photo = await resizeImage(file);
  onProgress("Uploading…");
  const blob = await upload(`${photoPrefix}${crypto.randomUUID()}.jpg`, photo, {
    access: "private",
    handleUploadUrl: "/api/uploads",
    contentType: "image/jpeg",
  });
  return { photo, pathname: blob.pathname };
}
