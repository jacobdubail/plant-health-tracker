import { HEALTH_STATUS_TEXT, HealthStatusBadge, healthStatusPhrase } from "@/components/health-status";
import { formatDay } from "@/lib/due-label";
import type { LatestAssessment } from "@/server/plant-history";

/**
 * The latest Health Assessment, including how the Plant changed since the Check-in before
 * it. `lead` sets it as the Plant page's lead: a status word, serif summary and unboxed
 * issues (two columns on desktop). Without it, the compact form with a badge.
 */
export function Health({ assessment, lead = false }: { assessment: LatestAssessment; lead?: boolean }) {
  const when = formatDay(assessment.takenOn);
  return (
    <div className="flex flex-col gap-3">
      {!lead && (
        <div className="flex items-center justify-between gap-2">
          <HealthStatusBadge status={assessment.status} />
          <time dateTime={assessment.takenOn} className="text-sm text-subtle">
            Checked in {when}
          </time>
        </div>
      )}
      {lead && (
        <p className="flex flex-col gap-1.5 lg:flex-row lg:items-baseline lg:gap-3.5">
          <span className={`font-serif text-[34px] leading-none lg:text-[40px] ${HEALTH_STATUS_TEXT[assessment.status]}`}>
            {healthStatusPhrase(assessment.status)}
          </span>
          <span className="text-[13px] text-subtle lg:text-sm">
            Health Assessment · <time dateTime={assessment.takenOn}>{when}</time>
          </span>
        </p>
      )}
      <p className={lead ? "mt-1 font-serif text-lg leading-snug lg:text-[21px] lg:leading-normal" : ""}>{assessment.summary}</p>
      {assessment.comparison && <p className={`text-muted ${lead ? "text-[15px] lg:text-base" : ""}`}>{assessment.comparison}</p>}
      {assessment.issues.length > 0 && (
        <ul className={lead ? "mt-1 flex flex-col divide-y divide-hairline border-t border-hairline lg:mt-4 lg:grid lg:grid-cols-2 lg:gap-x-7 lg:gap-y-5 lg:divide-y-0 lg:border-t-0" : "flex flex-col gap-2"}>
          {assessment.issues.map((issue, i) => (
            <li key={i} className={lead ? "py-3 lg:p-0" : "rounded-xl border border-border p-3"}>
              <p className={lead ? "font-serif text-[17px] leading-snug lg:text-[19px]" : "font-medium"}>{issue.title}</p>
              <p className={`text-sm text-muted ${lead ? "mt-0.5 lg:mt-1 lg:text-[15px]" : ""}`}>{issue.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
