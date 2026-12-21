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
    <ul className="flex flex-col divide-y divide-border lg:divide-hairline lg:border-b lg:border-hairline">
      {history.map((watering) => (
        <li key={watering.id} className="flex items-center justify-between gap-3 py-2 lg:grid lg:grid-cols-[92px_1fr_auto] lg:gap-4 lg:py-3.5 lg:text-[15px]">
          <time dateTime={watering.wateredOn} className="lg:text-subtle">
            {formatDay(watering.wateredOn)}
          </time>
          <span className="hidden lg:inline">Watered</span>
          {undo?.(watering)}
        </li>
      ))}
    </ul>
  );
}
