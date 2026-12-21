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
  if (recommendations.length === 0) return <p className="text-muted">No open Recommendations.</p>;
  return (
    <ul className="flex flex-col divide-y divide-border lg:divide-hairline lg:border-b lg:border-hairline">
      {recommendations.map((r) => (
        <li key={r.id} className="flex flex-col gap-2 py-3 lg:gap-3 lg:py-5 lg:first:pt-1">
          <div>
            <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:items-baseline lg:justify-between lg:gap-4">
              <p className="font-medium lg:font-serif lg:text-[19px] lg:leading-snug lg:font-normal">{r.title}</p>
              {r.looksResolved && <LooksResolvedBadge />}
            </div>
            <p className="text-sm text-muted lg:mt-1 lg:text-[15px]">{r.detail}</p>
          </div>
          {r.notes.length > 0 && (
            <ul className="flex flex-col gap-1 border-l-2 border-border pl-3 text-sm lg:border-l lg:border-hairline lg:font-serif lg:text-[15px] lg:text-muted lg:italic">
              {r.notes.map((n, i) => (
                <li key={`${n.checkInId}-${i}`}>
                  <time dateTime={n.on} className="text-subtle lg:mr-1.5 lg:font-sans lg:text-[13px] lg:not-italic">
                    {formatDay(n.on)}
                  </time>
                  <span className="text-subtle lg:hidden"> · </span>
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
  return (
    <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-green-900 lg:border lg:border-leaf/40 lg:bg-transparent lg:font-normal lg:text-leaf">
      Looks resolved
    </span>
  );
}
