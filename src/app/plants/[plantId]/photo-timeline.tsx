import Link from "next/link";
import type { HealthStatus } from "@/contracts/health";
import type { PhotoLinks } from "@/contracts/photos";
import type { LocalDate } from "@/domain/local-date";
import { HEALTH_STATUS_TEXT, healthStatusLabel } from "@/components/health-status";
import { Photo } from "@/components/photo";

export interface TimelineCheckIn {
  id: string;
  takenOn: LocalDate;
  status: HealthStatus;
  photo: PhotoLinks;
}

const shortDay = (date: LocalDate) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

/**
 * Check-ins as a horizontal strip, oldest on the left. The list is newest first and laid
 * out with `flex-row-reverse`, so the strip opens on the latest without any script.
 * A film strip of tall frames with the status as a word.
 */
export function PhotoTimeline({ plantId, checkIns }: { plantId: string; checkIns: TimelineCheckIn[] }) {
  if (checkIns.length === 0) return <p className="text-muted">No Check-ins yet.</p>;
  return (
    <ol className="-mx-5 flex flex-row-reverse justify-end gap-2.5 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 lg:mx-0 lg:gap-3.5 lg:px-0">
      {checkIns.toReversed().map((c) => (
        <li key={c.id} className="shrink-0">
          <Link href={`/plants/${plantId}/check-ins/${c.id}`} className="flex w-24 flex-col gap-1.5 lg:w-33 lg:gap-2">
            <Photo photo={c.photo} size="thumb" className="aspect-[132/160] w-24 rounded-xs lg:w-33" />
            <span className="flex items-baseline justify-between gap-1 text-xs whitespace-nowrap lg:text-[13px]">
              <time dateTime={c.takenOn} className="text-muted">
                {shortDay(c.takenOn)}
              </time>
              <span className={HEALTH_STATUS_TEXT[c.status]}>{healthStatusLabel(c.status)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
