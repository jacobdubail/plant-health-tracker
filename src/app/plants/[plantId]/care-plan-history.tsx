import { formatDay } from "@/lib/due-label";
import { describeCarePlanHistory, type CarePlanRevisionEntry } from "@/lib/care-plan-history";

/** Every Care Plan revision, newest first: what changed and why. */
export function CarePlanHistory({ revisions }: { revisions: CarePlanRevisionEntry[] }) {
  if (revisions.length === 0) return <p className="text-muted">No Care Plan yet.</p>;
  return (
    <ol className="flex flex-col divide-y divide-border lg:divide-hairline lg:border-b lg:border-hairline">
      {describeCarePlanHistory(revisions).map((line, i) => (
        <li key={i} className="flex flex-col py-2 lg:grid lg:grid-cols-[92px_1fr] lg:gap-4 lg:py-3.5">
          <span className="lg:contents">
            <time dateTime={line.on} className="font-medium lg:text-[15px] lg:font-normal lg:text-subtle">
              {formatDay(line.on)}
            </time>
            <span className="lg:hidden">: </span>
            <span className="lg:text-[15px]">
              {line.change}
              <span className="hidden text-sm text-muted lg:block">{line.rationale}</span>
            </span>
          </span>
          <span className="text-sm text-muted lg:hidden">{line.rationale}</span>
        </li>
      ))}
    </ol>
  );
}
