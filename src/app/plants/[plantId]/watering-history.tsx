import type { PlantSummary } from "@/contracts/plants";
import { formatDay } from "@/lib/due-label";
import type { WateringRecord } from "@/server/waterings/watering-service";
import { UndoWateringButton } from "./undo-watering-button";

/** Newest first; each Watering can be undone. */
export function WateringHistory({ plant, history }: { plant: PlantSummary; history: WateringRecord[] }) {
  if (history.length === 0) {
    return <p className="text-zinc-600">No Waterings logged yet.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-zinc-100">
      {history.map((watering) => (
        <li key={watering.id} className="flex items-center justify-between gap-3 py-2">
          <time dateTime={watering.wateredOn}>{formatDay(watering.wateredOn)}</time>
          <UndoWateringButton plantId={plant.id} wateringId={watering.id} label={`${plant.nickname} on ${formatDay(watering.wateredOn)}`} />
        </li>
      ))}
    </ul>
  );
}
