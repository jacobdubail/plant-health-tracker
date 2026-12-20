import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import type { PlantSummary } from "@/contracts/plants";
import { dueLabel, formatDay } from "@/lib/due-label";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { careService } from "@/server/care";
import { loadPlants } from "@/server/plants";
import { PlantThumb } from "./plant-thumb";
import { WateredButton } from "./watered-button";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 p-4 sm:p-8 lg:max-w-6xl">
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
        <Overview />
      </Suspense>
    </main>
  );
}

async function Overview() {
  const ownerId = await requireOwnerPage();
  const [{ today, plants, dueToday, overdue }, openRecommendations] = await Promise.all([
    loadPlants(ownerId),
    careService().openRecommendationCount(ownerId),
  ]);

  if (plants.length === 0) {
    return (
      <section className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-600">
        No Plants yet.
        <ArchivedLink />
      </section>
    );
  }

  // Desktop: Today on the left, All Plants on the right.
  return (
    <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
      <TodayView today={today} dueToday={dueToday} overdue={overdue} openRecommendations={openRecommendations} />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">All Plants</h2>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {plants.map((plant) => (
            <PlantCard key={plant.id} plant={plant} today={today} />
          ))}
        </ul>
        <ArchivedLink />
      </section>
    </div>
  );
}

function TodayView({
  today,
  dueToday,
  overdue,
  openRecommendations,
}: {
  today: string;
  dueToday: PlantSummary[];
  overdue: PlantSummary[];
  openRecommendations: number;
}) {
  return (
    <section aria-labelledby="today-heading" className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 id="today-heading" className="text-lg font-semibold">
            Today
          </h2>
          <span className="text-sm text-zinc-500">{formatDay(today)}</span>
        </div>
        {overdue.length + dueToday.length > 0 && (
          <Link href="/water" className="rounded-full bg-sky-700 px-4 py-2 text-sm font-medium text-white">
            Watered all due
          </Link>
        )}
      </div>

      {overdue.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-red-700">Overdue</h3>
          <ul className="flex flex-col divide-y divide-zinc-100">
            {overdue.map((plant) => (
              <TodayRow key={plant.id} plant={plant} today={today} overdue />
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-sky-800">Due today</h3>
        {dueToday.length > 0 ? (
          <ul className="flex flex-col divide-y divide-zinc-100">
            {dueToday.map((plant) => (
              <TodayRow key={plant.id} plant={plant} today={today} />
            ))}
          </ul>
        ) : (
          <p className="text-zinc-600">Nothing needs water today.</p>
        )}
      </div>

      <p className="text-sm text-zinc-600">
        {openRecommendations === 0
          ? "No open Recommendations."
          : `${openRecommendations} open ${openRecommendations === 1 ? "Recommendation" : "Recommendations"} across your Plants.`}
      </p>
    </section>
  );
}

function ArchivedLink() {
  return (
    <Link href="/plants/archived" className="self-start text-sm text-zinc-600 underline">
      Archived Plants
    </Link>
  );
}

function TodayRow({ plant, today, overdue = false }: { plant: PlantSummary; today: string; overdue?: boolean }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <PlantThumb plant={plant} className="size-12 rounded-xl" />
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={`/plants/${plant.id}`} className="truncate font-medium">
          {plant.nickname}
        </Link>
        {overdue && plant.watering && (
          <span className="text-sm font-medium text-red-700">{dueLabel(plant.watering.dueOn, today)}</span>
        )}
      </div>
      <WateredButton plantId={plant.id} nickname={plant.nickname} />
    </li>
  );
}

function PlantCard({ plant, today }: { plant: PlantSummary; today: string }) {
  const watering = plant.watering;
  const isOverdue = watering !== null && watering.dueOn < today;
  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm">
      <Link href={`/plants/${plant.id}`} tabIndex={-1} aria-hidden>
        <PlantThumb plant={plant} className="aspect-square w-full" />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <Link href={`/plants/${plant.id}`} className="font-medium">
            {plant.nickname}
          </Link>
          <p className="text-sm italic text-zinc-600">{plant.species.scientificName}</p>
        </div>
        {watering && (
          <div className="mt-auto flex flex-col gap-2">
            <p className={`text-sm ${isOverdue ? "font-medium text-red-700" : "text-zinc-700"}`}>
              <span className="text-zinc-500">Water: </span>
              {dueLabel(watering.dueOn, today)}
            </p>
            {watering.offDay && (
              <p className="rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-900">
                Off-day: its ±{watering.toleranceDays}-day window misses every Watering Day, so it keeps its own date.
              </p>
            )}
            <WateredButton plantId={plant.id} nickname={plant.nickname} />
          </div>
        )}
      </div>
    </li>
  );
}
