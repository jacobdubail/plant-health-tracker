/**
 * Signed photo links expire at the end of the hour after the current one, so every render
 * in the same hour signs the same `validUntil` and gets the same URL, and the browser
 * reuses its cached photo. A link handed out is valid for between one and two hours.
 */
export const LINK_WINDOW_MS = 60 * 60 * 1000;

export function linkValidUntil(nowMs: number): number {
  return (Math.floor(nowMs / LINK_WINDOW_MS) + 2) * LINK_WINDOW_MS;
}

/** The shortest time a link signed at `nowMs` stays valid: cached output holding links must not outlive it. */
export function minLinkLifetimeMs(nowMs: number): number {
  return linkValidUntil(nowMs) - nowMs;
}
