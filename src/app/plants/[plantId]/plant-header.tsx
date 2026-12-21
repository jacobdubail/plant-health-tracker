import type { ReactNode } from "react";
import type { PlantSummary } from "@/contracts/plants";
import { Photo, PLANT_COLUMN_SIZES } from "@/components/photo";

/** Photo, nickname and Species; `children` sits beside the name (Edit link or Archived badge). */
export function PlantHeader({ plant, children }: { plant: PlantSummary; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3">
      <Photo photo={plant.photo} size="responsive" sizes={PLANT_COLUMN_SIZES} priority className="aspect-square w-full rounded-2xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{plant.nickname}</h1>
          <p className="italic text-muted">{plant.species.scientificName}</p>
        </div>
        {children}
      </div>
    </header>
  );
}
