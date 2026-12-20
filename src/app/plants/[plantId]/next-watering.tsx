import type { PlantSummary, PlantWatering } from "@/contracts/plants";
import { dueLabel } from "@/lib/due-label";
import { WateredButton } from "../../watered-button";

export function NextWatering({ plant, watering, today }: { plant: PlantSummary; watering: PlantWatering; today: string }) {
  const overdue = watering.dueOn < today;
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex flex-col">
        <span className={overdue ? "font-medium text-red-700" : ""}>{dueLabel(watering.dueOn, today)}</span>
        <span className="text-sm text-zinc-500">
          Every {watering.intervalDays} days, ±{watering.toleranceDays}
          {watering.offDay && " · keeps its own date (misses every Watering Day)"}
        </span>
      </div>
      <WateredButton plantId={plant.id} nickname={plant.nickname} />
    </div>
  );
}
