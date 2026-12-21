import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { requireOwner } from "@/server/auth/owner";
import { isVariantPathname } from "@/lib/photo-variants";
import { isOwnedPhoto } from "@/server/photos";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Issues client-upload tokens so photos go straight from the device to private Blob. */
export async function POST(request: Request): Promise<Response> {
  const gate = await requireOwner();
  if ("response" in gate) return gate.response;

  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!isOwnedPhoto(gate.ownerId, pathname)) throw new Error("Photo path outside the owner's folder");
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
          maximumSizeInBytes: MAX_PHOTO_BYTES,
          // A resized copy is named from its original, which already carries a random suffix.
          // Without one it can't overwrite: Blob refuses an existing pathname by default.
          addRandomSuffix: !isVariantPathname(pathname),
        };
      },
    });
    return Response.json(result);
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 400 });
  }
}
