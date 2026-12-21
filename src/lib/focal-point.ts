/**
 * Where the Plant sits in a Check-in photo: the center of its foliage, 0–1 from the
 * top-left. Originals stay uncropped; each view crops around this point at render.
 */
export interface FocalPoint {
  x: number;
  y: number;
}

const unit = (n: unknown): number | null => (typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null);

/** Clamps to 0–1; anything malformed is null, which means centered. */
export function toFocalPoint(value: unknown): FocalPoint | null {
  if (!value || typeof value !== "object") return null;
  const x = unit((value as { x?: unknown }).x);
  const y = unit((value as { y?: unknown }).y);
  return x === null || y === null ? null : { x, y };
}

/** CSS `object-position` for the point; undefined keeps the browser's centered default. */
export function objectPosition(focus: FocalPoint | null | undefined): string | undefined {
  if (!focus) return undefined;
  const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
  return `${pct(focus.x)} ${pct(focus.y)}`;
}
