import type { PlantSummary, PlantWatering } from "@/contracts/plants";
import { dueLabel, formatDay } from "@/lib/due-label";
import { WateredButton } from "../../watered-button";

/** When the Plant is due, set large, with the plan, the last Watering and the Watered button. */
export function NextWatering({ plant, watering, today }: { plant: PlantSummary; watering: PlantWatering; today: string }) {
  const overdue = watering.dueOn < today;
  return (
    <div className="flex items-center justify-between gap-3 border-b border-hairline pt-1 pb-4 lg:pb-5">
      <div className="flex flex-col">
        <span className={`font-serif text-[26px] leading-tight lg:text-3xl ${overdue ? "text-danger" : ""}`}>
          {!overdue && "Due "}
          {dueLabel(watering.dueOn, today)}
        </span>
        <span className="text-[13px] text-subtle lg:text-sm lg:text-muted">
          Every {watering.intervalDays} days, ±{watering.toleranceDays}
          {!watering.lastWateredAssumed && ` · last watered ${formatDay(watering.lastWateredOn)}`}
          {watering.offDay && " · keeps its own date (misses every Watering Day)"}
        </span>
      </div>
      <WateredButton
        plantId={plant.id}
        nickname={plant.nickname}
        variant="outline"
        className="shrink-0"
      />
    </div>
  );
}
