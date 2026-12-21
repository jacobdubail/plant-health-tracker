import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import type { PlantSummary } from "@/contracts/plants";
import { dueLabel, formatDay } from "@/lib/due-label";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { cachedCareService } from "@/server/care";
import { loadPlants } from "@/server/plants";
import { Photo } from "@/components/photo";
import { Loading, Skeleton } from "@/components/skeleton";
import { WateredButton } from "./watered-button";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 p-4 sm:p-8 lg:max-w-6xl">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Plants</h1>
        <div className="flex items-center gap-4">
          <Link href="/settings" className="text-sm text-muted underline">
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
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview />
      </Suspense>
    </main>
  );
}

async function Overview() {
  const ownerId = await requireOwnerPage();
  const [{ today, plants, dueToday, overdue }, openRecommendations] = await Promise.all([
    loadPlants(ownerId),
    cachedCareService().openRecommendationCount(ownerId),
  ]);

  if (plants.length === 0) {
    return (
      <section className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border-strong p-10 text-center text-muted">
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
    <section aria-labelledby="today-heading" className="flex flex-col gap-4 rounded-2xl bg-surface p-4 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 id="today-heading" className="text-lg font-semibold">
            Today
          </h2>
          <span className="text-sm text-subtle">{formatDay(today)}</span>
        </div>
        {overdue.length + dueToday.length > 0 && (
          <Link href="/water" className="rounded-full bg-sky-700 px-4 py-2 text-sm font-medium text-white">
            Watered all due
          </Link>
        )}
      </div>

      {overdue.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-danger">Overdue</h3>
          <ul className="flex flex-col divide-y divide-border">
            {overdue.map((plant) => (
              <TodayRow key={plant.id} plant={plant} today={today} overdue />
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-sky-800 dark:text-sky-300">Due today</h3>
        {dueToday.length > 0 ? (
          <ul className="flex flex-col divide-y divide-border">
            {dueToday.map((plant) => (
              <TodayRow key={plant.id} plant={plant} today={today} />
            ))}
          </ul>
        ) : (
          <p className="text-muted">Nothing needs water today.</p>
        )}
      </div>

      <p className="text-sm text-muted">
        {openRecommendations === 0
          ? "No open Recommendations."
          : `${openRecommendations} open ${openRecommendations === 1 ? "Recommendation" : "Recommendations"} across your Plants.`}
      </p>
    </section>
  );
}

function ArchivedLink() {
  return (
    <Link href="/plants/archived" className="self-start text-sm text-muted underline">
      Archived Plants
    </Link>
  );
}

function TodayRow({ plant, today, overdue = false }: { plant: PlantSummary; today: string; overdue?: boolean }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <Photo photo={plant.photo} size="thumb" priority className="size-12 rounded-xl" />
      <div className="flex min-w-0 flex-1 flex-col">
        <Link href={`/plants/${plant.id}`} className="truncate font-medium">
          {plant.nickname}
        </Link>
        {overdue && plant.watering && (
          <span className="text-sm font-medium text-danger">{dueLabel(plant.watering.dueOn, today)}</span>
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
    <li className="flex flex-col overflow-hidden rounded-2xl bg-surface shadow-sm">
      <Link href={`/plants/${plant.id}`} tabIndex={-1} aria-hidden>
        <Photo photo={plant.photo} size="thumb" className="aspect-square w-full" />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <div>
          <Link href={`/plants/${plant.id}`} className="font-medium">
            {plant.nickname}
          </Link>
          <p className="text-sm italic text-muted">{plant.species.scientificName}</p>
        </div>
        {watering && (
          <div className="mt-auto flex flex-col gap-2">
            <p className={`text-sm ${isOverdue ? "font-medium text-danger" : "text-muted"}`}>
              <span className="text-subtle">Water: </span>
              {dueLabel(watering.dueOn, today)}
            </p>
            {watering.offDay && (
              <p className="rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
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

function OverviewSkeleton() {
  return (
    <Loading label="Loading Plants…" className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
      <div className="flex flex-col gap-4 rounded-2xl bg-surface p-4 shadow-sm sm:p-6">
        <Skeleton className="h-6 w-40" />
        {Array.from({ length: 2 }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <Skeleton className="size-12 rounded-xl" />
            <Skeleton className="h-5 flex-1" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
        ))}
        <Skeleton className="h-4 w-3/4" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-28" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex flex-col overflow-hidden rounded-2xl bg-surface shadow-sm">
              <Skeleton className="aspect-square w-full rounded-none" />
              <div className="flex flex-col gap-2 p-3">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}
