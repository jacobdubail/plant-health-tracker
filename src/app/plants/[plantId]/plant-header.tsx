import Link from "next/link";
import type { PlantSummary } from "@/contracts/plants";
import { PlantThumb } from "../../plant-thumb";

export function PlantHeader({ plant }: { plant: PlantSummary }) {
  return (
    <header className="flex flex-col gap-3">
      <PlantThumb plant={plant} className="aspect-square w-full rounded-2xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{plant.nickname}</h1>
          <p className="italic text-zinc-600">{plant.species.scientificName}</p>
        </div>
        <Link href={`/plants/${plant.id}/edit`} className="shrink-0 pt-1 text-sm text-zinc-600 underline">
          Edit
        </Link>
      </div>
    </header>
  );
}
