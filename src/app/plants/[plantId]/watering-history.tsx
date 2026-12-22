import type { ReactNode } from "react";
import { formatDay } from "@/lib/due-label";
import type { WateringRecord } from "@/server/waterings/watering-service";

/** Newest first, each with its `undo` control when given. */
export function WateringHistory({
  history,
  undo,
}: {
  history: WateringRecord[];
  /** Left out for an Archived Plant. */
  undo?: (watering: WateringRecord) => ReactNode;
}) {
  if (history.length === 0) {
    return <p className="text-muted">No Waterings logged yet.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-hairline border-b border-hairline">
      {history.map((watering) => (
        <li key={watering.id} className="grid grid-cols-[88px_1fr_auto] items-center gap-3 py-2 text-[15px] lg:grid-cols-[92px_1fr_auto] lg:gap-4 lg:py-3.5">
          <time dateTime={watering.wateredOn} className="text-subtle">
            {formatDay(watering.wateredOn)}
          </time>
          <span>Watered</span>
          {undo?.(watering)}
        </li>
      ))}
    </ul>
  );
}
