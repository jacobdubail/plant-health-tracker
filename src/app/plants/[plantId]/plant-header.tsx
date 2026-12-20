import type { PlantSummary } from "@/contracts/plants";
import { PlantThumb } from "../../plant-thumb";

export function PlantHeader({ plant }: { plant: PlantSummary }) {
  return (
    <header className="flex flex-col gap-3">
      <PlantThumb plant={plant} className="aspect-square w-full rounded-2xl" />
      <div>
        <h1 className="text-2xl font-semibold">{plant.nickname}</h1>
        <p className="italic text-zinc-600">{plant.species.scientificName}</p>
      </div>
    </header>
  );
}
