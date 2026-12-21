import "server-only";
import { del, get, head, issueSignedToken, presignUrl, type IssuedSignedToken } from "@vercel/blob";
import { cacheLife, io } from "next/cache";
import type { PhotoLinks } from "@/contracts/photos";
import { toFocalPoint, type FocalPoint } from "@/lib/focal-point";
import { allPhotoPathnames, photoPathnames, type PhotoVariantFormat } from "@/lib/photo-variants";
import { linkValidUntil, LINK_WINDOW_MS } from "./photo-link-window";

export { isOwnedPhoto, ownerPhotoPrefix } from "./photo-paths";

/** A Check-in photo as stored: its original's pathname and the format of its copies, if any. */
export interface StoredPhoto {
  pathname: string;
  variants: PhotoVariantFormat | null;
  /** Where the Plant sits in the photo; null or missing means centered. */
  focus?: FocalPoint | null;
}

export async function readPhoto(pathname: string): Promise<Blob | null> {
  const result = await get(pathname, { access: "private" });
  if (!result || result.statusCode !== 200) return null;
  return new Response(result.stream).blob();
}

/** Removes the original and every resized copy; missing ones are ignored. */
export async function deletePhoto(pathname: string): Promise<void> {
  await del(allPhotoPathnames(pathname));
}

/** One call for the batch, copies included; pathnames that no longer exist are ignored. */
export async function deletePhotos(pathnames: string[]): Promise<void> {
  if (pathnames.length === 0) return;
  await del(pathnames.flatMap(allPhotoPathnames));
}

/**
 * The format the device says it uploaded copies in, if the thumb copy really exists.
 * A failed or skipped copy upload leaves the Check-in on its original at every size.
 */
export async function confirmVariants(pathname: string, format: PhotoVariantFormat | null | undefined): Promise<PhotoVariantFormat | null> {
  if (!format) return null;
  try {
    await head(photoPathnames(pathname, format).thumb);
    return format;
  } catch {
    return null;
  }
}

/**
 * One signing token per link window, shared across instances, so the same photo signs to
 * the same URL. `presignUrl` is a local HMAC over (token, pathname, validUntil); only
 * issuing the token calls Blob. The token can read any photo until `validUntil`, so it
 * stays server-side in the runtime cache and never reaches a client.
 */
async function windowToken(validUntil: number): Promise<IssuedSignedToken> {
  "use cache: remote";
  // Never revalidate within the window: a fresh token would change every URL.
  cacheLife({ stale: 60, revalidate: 2 * LINK_WINDOW_MS / 1000, expire: 2 * LINK_WINDOW_MS / 1000 });
  return issueSignedToken({ pathname: "*", operations: ["get"], validUntil });
}

/** Per-instance memo in front of the remote cache; only the current window is kept. */
let memo: { validUntil: number; token: Promise<IssuedSignedToken> } | null = null;

function tokenFor(validUntil: number): Promise<IssuedSignedToken> {
  if (memo?.validUntil !== validUntil) {
    const token = windowToken(validUntil);
    memo = { validUntil, token };
    token.catch(() => {
      if (memo?.token === token) memo = null;
    });
  }
  return memo.token;
}

/** Signed links for each photo at every size, keyed by the original's pathname. */
export async function signPhotos(photos: readonly StoredPhoto[]): Promise<Map<string, PhotoLinks>> {
  const links = new Map<string, PhotoLinks>();
  if (photos.length === 0) return links;
  await io(); // the link window comes from the clock: request time only
  const validUntil = linkValidUntil(Date.now());
  const token = await tokenFor(validUntil);
  const sign = async (pathname: string) =>
    (await presignUrl(token, { operation: "get", pathname, access: "private", validUntil })).presignedUrl;
  await Promise.all(
    photos.map(async ({ pathname, variants, focus }) => {
      const paths = photoPathnames(pathname, variants);
      const [full, large, thumb] = await Promise.all([sign(paths.full), sign(paths.large), sign(paths.thumb)]);
      // Re-checked here: cached rows from before the column existed, or a hand-edited row.
      links.set(pathname, { full, large, thumb, focus: toFocalPoint(focus) });
    }),
  );
  return links;
}
