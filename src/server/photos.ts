import "server-only";
import { del, get, issueSignedToken, presignUrl } from "@vercel/blob";

export { isOwnedPhoto, ownerPhotoPrefix } from "./photo-paths";

const SIGNED_LINK_TTL_MS = 60 * 60 * 1000;

export async function readPhoto(pathname: string): Promise<Blob | null> {
  const result = await get(pathname, { access: "private" });
  if (!result || result.statusCode !== 200) return null;
  return new Response(result.stream).blob();
}

export async function deletePhoto(pathname: string): Promise<void> {
  await del(pathname);
}

/** One call for the batch; pathnames that no longer exist are ignored. */
export async function deletePhotos(pathnames: string[]): Promise<void> {
  await del(pathnames);
}

/** Short-lived signed links for private photos, one control-plane call per batch. */
export async function signPhotoLinks(pathnames: readonly string[]): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  if (pathnames.length === 0) return links;
  const validUntil = Date.now() + SIGNED_LINK_TTL_MS;
  const token = await issueSignedToken({ pathname: "*", operations: ["get"], validUntil });
  await Promise.all(
    pathnames.map(async (pathname) => {
      const { presignedUrl } = await presignUrl(token, { operation: "get", pathname, access: "private", validUntil });
      links.set(pathname, presignedUrl);
    }),
  );
  return links;
}
