import Link from "next/link";
import { Suspense } from "react";
import { RowsSkeleton } from "@/components/skeleton";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { listPlants } from "@/server/plants";
import { Photo } from "@/components/photo";

export default function ArchivedPlantsPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <nav>
        <Link href="/" className="text-sm text-muted underline">
          ← Plants
        </Link>
      </nav>
      <h1 className="text-2xl font-semibold">Archived Plants</h1>
      <Suspense fallback={<RowsSkeleton label="Loading Archived Plants…" />}>
        <ArchivedPlants />
      </Suspense>
    </main>
  );
}

async function ArchivedPlants() {
  const plants = await listPlants(await requireOwnerPage(), "archived");
  if (plants.length === 0) return <p className="text-muted">No Archived Plants.</p>;
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {plants.map((plant) => (
        <li key={plant.id}>
          <Link href={`/plants/${plant.id}`} className="flex flex-col gap-2">
            <Photo photo={plant.photo} size="thumb" className="aspect-square w-full rounded-2xl grayscale" />
            <span className="font-medium">{plant.nickname}</span>
            <span className="text-sm italic text-muted">{plant.species.scientificName}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
