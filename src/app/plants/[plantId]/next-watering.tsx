import type { PlantSummary, PlantWatering } from "@/contracts/plants";
import { dueLabel, formatDay } from "@/lib/due-label";
import { WateredButton } from "../../watered-button";

/** When the Plant is due and the Watered button. Desktop sets the due date large, with the last Watering beside the plan. */
export function NextWatering({ plant, watering, today }: { plant: PlantSummary; watering: PlantWatering; today: string }) {
  const overdue = watering.dueOn < today;
  return (
    <div className="flex items-center justify-between gap-3 lg:border-b lg:border-hairline lg:pt-1 lg:pb-5">
      <div className="flex flex-col">
        <span className={`lg:font-serif lg:text-3xl ${overdue ? "font-medium text-danger lg:font-normal" : ""}`}>
          {!overdue && <span className="hidden lg:inline">Due </span>}
          {dueLabel(watering.dueOn, today)}
        </span>
        <span className="text-sm text-subtle lg:text-muted">
          Every {watering.intervalDays} days, ±{watering.toleranceDays}
          {!watering.lastWateredAssumed && <span className="hidden lg:inline"> · last watered {formatDay(watering.lastWateredOn)}</span>}
          {watering.offDay && " · keeps its own date (misses every Watering Day)"}
        </span>
      </div>
      <WateredButton
        plantId={plant.id}
        nickname={plant.nickname}
        className="lg:border lg:border-muted lg:bg-transparent lg:px-4.5 lg:py-2 lg:text-foreground"
      />
    </div>
  );
}
