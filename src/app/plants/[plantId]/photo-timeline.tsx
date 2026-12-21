import Link from "next/link";
import type { HealthStatus } from "@/contracts/health";
import type { PhotoLinks } from "@/contracts/photos";
import type { LocalDate } from "@/domain/local-date";
import { HealthStatusBadge } from "@/components/health-status";
import { formatDay } from "@/lib/due-label";
import { Photo } from "@/components/photo";

export interface TimelineCheckIn {
  id: string;
  takenOn: LocalDate;
  status: HealthStatus;
  photo: PhotoLinks;
}

/**
 * Check-ins as a horizontal strip, oldest on the left. The list is newest first and laid
 * out with `flex-row-reverse`, so the strip opens on the latest without any script.
 */
export function PhotoTimeline({ plantId, checkIns }: { plantId: string; checkIns: TimelineCheckIn[] }) {
  if (checkIns.length === 0) return <p className="text-muted">No Check-ins yet.</p>;
  return (
    <ol className="-mx-4 flex flex-row-reverse justify-end gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
      {checkIns.toReversed().map((c) => (
        <li key={c.id} className="shrink-0">
          <Link href={`/plants/${plantId}/check-ins/${c.id}`} className="flex w-28 flex-col gap-1.5">
            <Photo photo={c.photo} size="thumb" className="aspect-square w-28 rounded-xl" />
            <time dateTime={c.takenOn} className="text-sm text-muted">
              {formatDay(c.takenOn)}
            </time>
            <span>
              <HealthStatusBadge status={c.status} />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
