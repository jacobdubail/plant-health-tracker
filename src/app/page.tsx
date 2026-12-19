import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { ensureOwnerSettings } from "@/server/owner-settings";
import { listPlants } from "@/server/plants";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Plants</h1>
        <div className="flex items-center gap-4">
          <Link href="/settings" className="text-sm text-zinc-700 underline">
            Settings
          </Link>
          <Link href="/plants/new" className="rounded-full bg-green-700 px-4 py-2 text-sm font-medium text-white">
            Add Plant
          </Link>
          <Suspense>
            <UserButton />
          </Suspense>
        </div>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading Plants…</p>}>
        <PlantGrid />
      </Suspense>
    </main>
  );
}

async function PlantGrid() {
  const ownerId = await requireOwnerPage();
  await ensureOwnerSettings(ownerId);
  const plants = await listPlants(ownerId);

  if (plants.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-600">
        No Plants yet.
      </section>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {plants.map((plant) => (
        <li key={plant.id} className="overflow-hidden rounded-2xl bg-white shadow-sm">
          {plant.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- short-lived signed link to a private photo
            <img src={plant.photoUrl} alt="" className="aspect-square w-full object-cover" />
          ) : (
            <div className="aspect-square w-full bg-zinc-100" />
          )}
          <div className="p-3">
            <p className="font-medium">{plant.nickname}</p>
            <p className="text-sm italic text-zinc-600">{plant.species.scientificName}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
