import type { ReactNode } from "react";
import type { PlantSummary } from "@/contracts/plants";
import { PlantThumb } from "../../plant-thumb";

/** Photo, nickname and Species; `children` sits beside the name (Edit link or Archived badge). */
export function PlantHeader({ plant, children }: { plant: PlantSummary; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3">
      <PlantThumb plant={plant} className="aspect-square w-full rounded-2xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{plant.nickname}</h1>
          <p className="italic text-zinc-600">{plant.species.scientificName}</p>
        </div>
        {children}
      </div>
    </header>
  );
}
