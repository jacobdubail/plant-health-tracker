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
    <ul className="flex flex-col divide-y divide-hairline border-b border-hairline">
      {recommendations.map((r) => (
        <li key={r.id} className="flex flex-col gap-2.5 py-4 first:pt-1 lg:gap-3 lg:py-5">
          <div>
            <div className="flex items-baseline justify-between gap-3 lg:gap-4">
              <p className="font-serif text-[17px] leading-snug lg:text-[19px]">{r.title}</p>
              {r.looksResolved && <LooksResolvedBadge />}
            </div>
            <p className="mt-1 text-sm text-muted lg:text-[15px]">{r.detail}</p>
          </div>
          {r.notes.length > 0 && (
            <ul className="flex flex-col gap-1 border-l border-hairline pl-3 font-serif text-[15px] text-muted italic">
              {r.notes.map((n, i) => (
                <li key={`${n.checkInId}-${i}`}>
                  <time dateTime={n.on} className="mr-1.5 font-sans text-[13px] text-subtle not-italic">
                    {formatDay(n.on)}
                  </time>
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
    <span className="rounded-full border border-leaf/40 px-2.5 py-0.5 text-xs whitespace-nowrap text-leaf">
      Looks resolved
    </span>
  );
}
