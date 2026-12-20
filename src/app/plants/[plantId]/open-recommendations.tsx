import type { ReactNode } from "react";
import type { LocalDate } from "@/domain/local-date";
import { formatDay } from "@/lib/due-label";

export interface OpenRecommendationView {
  id: string;
  title: string;
  detail: string;
  looksResolved: boolean;
  /** Notes later Health Assessments added, oldest first, dated in the owner's timezone. */
  notes: { checkInId: string; note: string; on: LocalDate }[];
}

/** Open Recommendations, oldest first, each with Assessor notes and, when given, its actions. */
export function OpenRecommendations({
  recommendations,
  actions,
}: {
  recommendations: OpenRecommendationView[];
  /** Done and Dismiss; left out for an Archived Plant. */
  actions?: (recommendation: OpenRecommendationView) => ReactNode;
}) {
  if (recommendations.length === 0) return <p className="text-zinc-600">No open Recommendations.</p>;
  return (
    <ul className="flex flex-col divide-y divide-zinc-100">
      {recommendations.map((r) => (
        <li key={r.id} className="flex flex-col gap-2 py-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{r.title}</p>
              {r.looksResolved && <LooksResolvedBadge />}
            </div>
            <p className="text-sm text-zinc-600">{r.detail}</p>
          </div>
          {r.notes.length > 0 && (
            <ul className="flex flex-col gap-1 border-l-2 border-zinc-200 pl-3 text-sm">
              {r.notes.map((n, i) => (
                <li key={`${n.checkInId}-${i}`}>
                  <time dateTime={n.on} className="text-zinc-500">
                    {formatDay(n.on)}
                  </time>
                  <span className="text-zinc-500"> · </span>
                  {n.note}
                </li>
              ))}
            </ul>
          )}
          {actions?.(r)}
        </li>
      ))}
    </ul>
  );
}

/** The latest Health Assessment thinks it's done; the owner still marks it done or dismisses it. */
function LooksResolvedBadge() {
  return <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-900">Looks resolved</span>;
}
