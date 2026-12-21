import Link from "next/link";
import { Suspense } from "react";
import { RowsSkeleton } from "@/components/skeleton";
import type { PlantSummary } from "@/contracts/plants";
import { dueLabel } from "@/lib/due-label";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { loadPlants } from "@/server/plants";
import { Photo } from "@/components/photo";
import { WateringForm } from "./watering-form";

/** "Watered all due": every due and overdue Plant, all ticked; untick any that were skipped. */
export default function WaterAllDuePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Watered all due</h1>
        <Link href="/" className="text-sm text-muted underline">
          Cancel
        </Link>
      </header>
      <Suspense fallback={<RowsSkeleton label="Loading Plants…" />}>
        <DuePlants />
      </Suspense>
    </main>
  );
}

async function DuePlants() {
  const ownerId = await requireOwnerPage();
  const { today, dueToday, overdue } = await loadPlants(ownerId);
  const due = [...overdue, ...dueToday];

  if (due.length === 0) {
    return (
      <p className="text-muted">
        Nothing needs water today.{" "}
        <Link href="/" className="underline">
          Back to Plants
        </Link>
      </p>
    );
  }

  return (
    <WateringForm total={due.length}>
      {due.map((plant) => (
        <DuePlantOption key={plant.id} plant={plant} today={today} />
      ))}
    </WateringForm>
  );
}

function DuePlantOption({ plant, today }: { plant: PlantSummary; today: string }) {
  const overdue = plant.watering !== null && plant.watering.dueOn < today;
  return (
    <li>
      <label className="flex cursor-pointer items-center gap-3 py-2">
        <input type="checkbox" name="plantId" value={plant.id} defaultChecked className="size-5 accent-sky-700" />
        <Photo photo={plant.photo} size="thumb" className="size-12 rounded-xl" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-medium">{plant.nickname}</span>
          {overdue && plant.watering && (
            <span className="text-sm font-medium text-danger">{dueLabel(plant.watering.dueOn, today)}</span>
          )}
        </span>
      </label>
    </li>
  );
}
