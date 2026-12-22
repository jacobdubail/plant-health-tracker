import { formatDay } from "@/lib/due-label";
import { describeCarePlanHistory, type CarePlanRevisionEntry } from "@/lib/care-plan-history";

/** Every Care Plan revision, newest first: what changed and why. */
export function CarePlanHistory({ revisions }: { revisions: CarePlanRevisionEntry[] }) {
  if (revisions.length === 0) return <p className="text-muted">No Care Plan yet.</p>;
  return (
    <ol className="flex flex-col divide-y divide-hairline border-b border-hairline">
      {describeCarePlanHistory(revisions).map((line, i) => (
        <li key={i} className="grid grid-cols-[88px_1fr] gap-3 py-3 text-[15px] lg:grid-cols-[92px_1fr] lg:gap-4 lg:py-3.5">
          <time dateTime={line.on} className="text-subtle">
            {formatDay(line.on)}
          </time>
          <span>
            {line.change}
            <span className="block text-sm text-muted">{line.rationale}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
