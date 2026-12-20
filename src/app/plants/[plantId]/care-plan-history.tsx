import { formatDay } from "@/lib/due-label";
import { describeCarePlanHistory, type CarePlanRevisionEntry } from "@/lib/care-plan-history";

/** Every Care Plan revision, newest first: what changed and why. */
export function CarePlanHistory({ revisions }: { revisions: CarePlanRevisionEntry[] }) {
  if (revisions.length === 0) return <p className="text-zinc-600">No Care Plan yet.</p>;
  return (
    <ol className="flex flex-col divide-y divide-zinc-100">
      {describeCarePlanHistory(revisions).map((line, i) => (
        <li key={i} className="flex flex-col py-2">
          <span>
            <time dateTime={line.on} className="font-medium">
              {formatDay(line.on)}
            </time>
            : {line.change}
          </span>
          <span className="text-sm text-zinc-600">{line.rationale}</span>
        </li>
      ))}
    </ol>
  );
}
