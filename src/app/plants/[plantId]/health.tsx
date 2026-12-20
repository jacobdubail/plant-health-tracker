import { HealthStatusBadge } from "@/components/health-status";
import { formatDay } from "@/lib/due-label";
import type { LatestAssessment } from "@/server/plant-history";

/** The latest Health Assessment, including how the Plant changed since the Check-in before it. */
export function Health({ assessment }: { assessment: LatestAssessment }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <HealthStatusBadge status={assessment.status} />
        <time dateTime={assessment.takenOn} className="text-sm text-zinc-500">
          Checked in {formatDay(assessment.takenOn)}
        </time>
      </div>
      <p>{assessment.summary}</p>
      {assessment.comparison && <p className="text-zinc-600">{assessment.comparison}</p>}
      {assessment.issues.length > 0 && (
        <ul className="flex flex-col gap-2">
          {assessment.issues.map((issue, i) => (
            <li key={i} className="rounded-xl border border-zinc-200 p-3">
              <p className="font-medium">{issue.title}</p>
              <p className="text-sm text-zinc-600">{issue.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
