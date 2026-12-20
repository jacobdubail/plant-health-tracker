import type { LocalDate } from "@/domain/local-date";

export interface CarePlanRevisionEntry {
  on: LocalDate;
  intervalDays: number;
  toleranceDays: number;
  rationale: string;
}

export interface CarePlanHistoryLine {
  on: LocalDate;
  /** "Every 7 days ± 2" for the first plan, then what changed: "interval 7 → 10 days, tolerance 2 → 3". */
  change: string;
  rationale: string;
}

/** Describes each revision against the one before it. Input and output are newest first. */
export function describeCarePlanHistory(revisions: readonly CarePlanRevisionEntry[]): CarePlanHistoryLine[] {
  return revisions.map((revision, i) => {
    const before = revisions[i + 1];
    return { on: revision.on, change: before ? changeFrom(before, revision) : planText(revision), rationale: revision.rationale };
  });
}

function planText({ intervalDays, toleranceDays }: CarePlanRevisionEntry): string {
  return `Every ${intervalDays} ${intervalDays === 1 ? "day" : "days"}${toleranceDays > 0 ? ` ± ${toleranceDays}` : ""}`;
}

function changeFrom(before: CarePlanRevisionEntry, after: CarePlanRevisionEntry): string {
  const parts = [
    before.intervalDays !== after.intervalDays && `interval ${before.intervalDays} → ${after.intervalDays} days`,
    before.toleranceDays !== after.toleranceDays && `tolerance ${before.toleranceDays} → ${after.toleranceDays}`,
  ].filter(Boolean);
  return parts.length ? parts.join(", ") : `${planText(after)} (unchanged)`;
}
