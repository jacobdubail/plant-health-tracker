/**
 * IANA timezone names. Validation goes through `Intl.DateTimeFormat` rather than
 * `Intl.supportedValuesOf("timeZone")`, which omits `UTC` and aliases like `US/Pacific`.
 */

/** Canonical IANA name for `value` (e.g. `US/Pacific` → `America/Los_Angeles`), or null if unknown. */
export function canonicalTimeZone(value: string): string | null {
  let resolved: string;
  try {
    resolved = new Intl.DateTimeFormat("en-US", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
  // Runtimes also accept raw offsets such as "+05:00"; those have no DST rules and aren't IANA names.
  return /^[+-]/.test(resolved) ? null : resolved;
}

/** Every timezone this runtime lists, for a picker. Always includes `current`. */
export function timeZoneOptions(current: string): string[] {
  const zones = Intl.supportedValuesOf("timeZone");
  return zones.includes(current) ? zones : [current, ...zones].sort();
}
