/**
 * Which two Check-ins the before/after slider shows. `timeline` is oldest first.
 * Picks that aren't in it fall back to the first and latest; the older one is always
 * "before". Null when there aren't two Check-ins to compare.
 */
export function comparePair<T extends { id: string; takenAt: Date }>(
  timeline: readonly T[],
  picked: { before?: string; after?: string },
): { before: T; after: T } | null {
  if (timeline.length < 2) return null;
  const find = (id?: string) => timeline.find((c) => c.id === id);
  const first = timeline[0];
  const latest = timeline[timeline.length - 1];

  const one = find(picked.before) ?? first;
  let other = find(picked.after) ?? latest;
  if (other === one) other = one === latest ? first : latest;
  return one.takenAt <= other.takenAt ? { before: one, after: other } : { before: other, after: one };
}
