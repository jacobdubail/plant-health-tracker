import { HEALTH_STATUS_TEXT, HealthStatusBadge, healthStatusPhrase } from "@/components/health-status";
import { formatDay } from "@/lib/due-label";
import type { LatestAssessment } from "@/server/plant-history";

/**
 * The latest Health Assessment, including how the Plant changed since the Check-in before
 * it. `lead` sets it as the Plant page's lead on desktop: a status word, serif summary and
 * issues in two columns. Phones always get the compact form.
 */
export function Health({ assessment, lead = false }: { assessment: LatestAssessment; lead?: boolean }) {
  const when = formatDay(assessment.takenOn);
  return (
    <div className="flex flex-col gap-3">
      <div className={`flex items-center justify-between gap-2 ${lead ? "lg:hidden" : ""}`}>
        <HealthStatusBadge status={assessment.status} />
        <time dateTime={assessment.takenOn} className="text-sm text-subtle">
          Checked in {when}
        </time>
      </div>
      {lead && (
        <p className="hidden items-baseline gap-3.5 lg:flex">
          <span className={`font-serif text-[40px] leading-none ${HEALTH_STATUS_TEXT[assessment.status]}`}>
            {healthStatusPhrase(assessment.status)}
          </span>
          <span className="text-sm text-subtle">
            Health Assessment · <time dateTime={assessment.takenOn}>{when}</time>
          </span>
        </p>
      )}
      <p className={lead ? "lg:mt-1 lg:font-serif lg:text-[21px] lg:leading-normal" : ""}>{assessment.summary}</p>
      {assessment.comparison && <p className="text-muted">{assessment.comparison}</p>}
      {assessment.issues.length > 0 && (
        <ul className={`flex flex-col gap-2 ${lead ? "lg:mt-4 lg:grid lg:grid-cols-2 lg:gap-x-7 lg:gap-y-5" : ""}`}>
          {assessment.issues.map((issue, i) => (
            <li key={i} className={`rounded-xl border border-border p-3 ${lead ? "lg:rounded-none lg:border-0 lg:p-0" : ""}`}>
              <p className={`font-medium ${lead ? "lg:font-serif lg:text-[19px] lg:leading-snug lg:font-normal" : ""}`}>{issue.title}</p>
              <p className={`text-sm text-muted ${lead ? "lg:mt-1 lg:text-[15px]" : ""}`}>{issue.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
