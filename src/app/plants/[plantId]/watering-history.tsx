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
    return <p className="text-zinc-600">No Waterings logged yet.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-zinc-100">
      {history.map((watering) => (
        <li key={watering.id} className="flex items-center justify-between gap-3 py-2">
          <time dateTime={watering.wateredOn}>{formatDay(watering.wateredOn)}</time>
          {undo?.(watering)}
        </li>
      ))}
    </ul>
  );
}
