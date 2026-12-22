import { UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { io } from "next/cache";
import { Suspense, type ReactNode } from "react";
import { HEALTH_STATUS_TEXT, healthStatusPhrase } from "@/components/health-status";
import { CheckIcon, DropIcon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { Loading, Skeleton } from "@/components/skeleton";
import type { PlantSummary } from "@/contracts/plants";
import { localDateIn, type LocalDate } from "@/domain/local-date";
import { nextWateringDayOnOrAfter } from "@/domain/watering-scheduler";
import { dueLabel, formatDay } from "@/lib/due-label";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { cachedCareService } from "@/server/care";
import { getOwnerSettings } from "@/server/owner-settings";
import { loadPlants } from "@/server/plants";
import { WateredButton } from "./watered-button";

/**
 * Home ("Small plates"): a Field Journal masthead, then I. Today (Plants due or watered
 * today, as small photo plates with a Watered drop on each) and II. The collection.
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col p-5 pb-28 sm:p-8 sm:pb-28 lg:px-20 lg:pt-14 lg:pb-20">
      <header className="flex items-end justify-between gap-4">
        <div>
          <Suspense fallback={<Skeleton className="h-3 w-40 lg:w-64" />}>
            <DateKicker />
          </Suspense>
          <h1 className="mt-2.5 font-serif text-[40px] leading-none font-normal tracking-[-0.02em] lg:mt-3.5 lg:text-[64px] lg:leading-[1.02]">
            Plants
          </h1>
        </div>
        <nav className="flex items-center gap-4 text-sm text-muted lg:gap-5 lg:pb-2.5">
          <Link href="/plants/archived" className="hidden underline underline-offset-3 lg:inline">
            Archived
          </Link>
          <Link href="/settings" className="underline underline-offset-3">
            Settings
          </Link>
          <Link href="/plants/new" className="hidden rounded-full border border-hairline px-4 py-1.5 text-foreground lg:inline-block">
            Add Plant
          </Link>
          <Suspense>
            <UserButton />
          </Suspense>
        </nav>
      </header>
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview />
      </Suspense>
      <Link
        href="/plants/new"
        className="fixed right-5 bottom-[max(1.75rem,env(safe-area-inset-bottom))] rounded-full border border-hairline bg-surface px-4.5 py-2.5 text-[15px] shadow-lg shadow-black/30 lg:hidden"
      >
        + Add Plant
      </Link>
    </main>
  );
}

/** "Monday · December 21", plus "Watering Day" when today is one. */
async function DateKicker() {
  const ownerId = await requireOwnerPage();
  const settings = await getOwnerSettings(ownerId);
  await io(); // the clock is read per request, never in a prerender
  const today = localDateIn(new Date(), settings.timezone);
  const date = new Date(`${today}T00:00:00Z`);
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" }).format(date);
  const day = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" }).format(date);
  const wateringDay = nextWateringDayOnOrAfter(today, settings.wateringWeekdays) === today;
  return (
    <p className="text-[11px] leading-none font-semibold tracking-[0.16em] text-subtle uppercase">
      {weekday} · {day}
      {wateringDay && " · Watering Day"}
    </p>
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
      <section className="mt-8 flex flex-col items-center gap-2 border-y border-hairline py-12 text-center text-muted">
        <p className="font-serif text-2xl text-foreground">No Plants yet.</p>
        <Link href="/plants/new" className="text-leaf underline underline-offset-3">
          Add your first Plant
        </Link>
        <ArchivedLink />
      </section>
    );
  }

  // Plants watered today stay in Today, checked off, until tomorrow.
  const wateredToday = plants.filter((p) => p.watering && !p.watering.lastWateredAssumed && p.watering.lastWateredOn === today);
  const todayPlants = [...overdue, ...dueToday, ...wateredToday];
  const inToday = new Set(todayPlants.map((p) => p.id));
  const checkedOff = new Set(wateredToday.map((p) => p.id));
  const collection = plants.filter((p) => !inToday.has(p.id));
  const toWater = overdue.length + dueToday.length;

  return (
    <>
      <section aria-labelledby="today-heading" className="mt-6 lg:mt-9">
        <JournalHeading id="today-heading" number="I" title="Today">
          {toWater > 0 && (
            <Link href="/water" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-leaf">
              <DropIcon />
              Watered all due
            </Link>
          )}
        </JournalHeading>
        <div className="mt-4 lg:mt-5 lg:flex lg:items-start lg:gap-9">
          {todayPlants.length > 0 ? (
            <ul className="grid grid-cols-3 gap-3 lg:shrink-0 lg:grid-cols-[repeat(3,12.5rem)] lg:gap-6">
              {todayPlants.map((plant) => (
                <TodayPlate key={plant.id} plant={plant} today={today} watered={checkedOff.has(plant.id)} />
              ))}
            </ul>
          ) : (
            <p className="font-serif text-lg text-muted italic lg:shrink-0">Nothing needs water today.</p>
          )}
          <div className="mt-3.5 lg:mt-0 lg:flex-1 lg:self-stretch lg:border-l lg:border-hairline lg:pl-7">
            <p className="hidden font-serif text-[40px] leading-none text-leaf lg:block">
              {toWater > 0 ? `${toWater} to water` : "All watered"}
            </p>
            {overdue.length > 0 && <OverdueLine overdue={overdue} today={today} />}
            <p className="font-serif text-sm text-subtle italic lg:mt-3.5 lg:text-[17px]">
              {openRecommendations === 0
                ? "No open Recommendations."
                : `${openRecommendations} open ${openRecommendations === 1 ? "Recommendation" : "Recommendations"} across your Plants.`}
            </p>
          </div>
        </div>
      </section>

      {collection.length > 0 && (
        <section aria-labelledby="collection-heading" className="mt-8 lg:mt-11">
          <JournalHeading id="collection-heading" number="II" title="The collection">
            <span className="hidden text-[13px] text-subtle lg:inline">
              {collection.length} {todayPlants.length > 0 ? "more " : ""}
              {collection.length === 1 ? "Plant" : "Plants"}
            </span>
          </JournalHeading>
          <ul className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:mt-5 lg:grid-cols-6 lg:gap-x-5.5 lg:gap-y-7">
            {collection.map((plant) => (
              <CollectionPlate key={plant.id} plant={plant} today={today} />
            ))}
          </ul>
        </section>
      )}
      <div className="mt-6 lg:hidden">
        <ArchivedLink />
      </div>
    </>
  );
}

/** Field Journal section heading: italic numeral, small caps, hairline rule; `children` sit on the right. */
function JournalHeading({ id, number, title, children }: { id: string; number: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-hairline pb-3.5">
      <h2 id={id} className="flex items-baseline gap-3 text-[11px] leading-none font-semibold tracking-[0.16em] text-subtle uppercase">
        <span aria-hidden className="font-serif text-[15px] font-normal tracking-normal text-leaf normal-case italic">
          {number}.
        </span>
        {title}
      </h2>
      {children}
    </div>
  );
}

function OverdueLine({ overdue, today }: { overdue: PlantSummary[]; today: LocalDate }) {
  const [first] = overdue;
  return (
    <p className="hidden text-[15px] text-muted lg:mt-2.5 lg:block">
      {overdue.length === 1 && first.watering ? (
        <>
          <span className="text-danger">{first.nickname}</span> is {dueLabel(first.watering.dueOn, today)}.
        </>
      ) : (
        <>
          <span className="text-danger">{overdue.length} Plants</span> are overdue.
        </>
      )}
    </p>
  );
}

function TodayPlate({ plant, today, watered }: { plant: PlantSummary; today: LocalDate; watered: boolean }) {
  const watering = plant.watering;
  const overdue = watering !== null && watering.dueOn < today;
  return (
    <li className="min-w-0">
      <div className="relative">
        <Link href={`/plants/${plant.id}`} tabIndex={-1} aria-hidden>
          <Photo photo={plant.photo} size="thumb" priority className="aspect-[4/5] w-full rounded-[3px]" />
        </Link>
        {watered ? (
          <span className="absolute right-2 bottom-2 grid size-9 place-items-center rounded-full bg-primary text-on-primary shadow-md shadow-black/40">
            <CheckIcon />
          </span>
        ) : (
          <WateredButton plantId={plant.id} nickname={plant.nickname} variant="drop" className="absolute right-2 bottom-2" />
        )}
      </div>
      <Link href={`/plants/${plant.id}`} className="mt-2 block truncate font-serif text-base leading-tight lg:mt-2.5 lg:text-[21px]">
        {plant.nickname}
      </Link>
      {watering && (
        <p className={`mt-0.5 text-xs lg:text-sm ${overdue ? "text-danger" : "text-leaf"}`}>
          {watered ? (
            <>
              <span className="sr-only">Watered today. </span>Next: {formatDay(watering.dueOn)}
            </>
          ) : overdue ? (
            dueLabel(watering.dueOn, today)
          ) : (
            "Due today"
          )}
        </p>
      )}
    </li>
  );
}

function CollectionPlate({ plant, today }: { plant: PlantSummary; today: LocalDate }) {
  return (
    <li className="min-w-0">
      <Link href={`/plants/${plant.id}`} tabIndex={-1} aria-hidden>
        <Photo photo={plant.photo} size="thumb" className="aspect-[132/160] w-full rounded-xs" />
      </Link>
      <Link href={`/plants/${plant.id}`} className="mt-2 block truncate font-serif text-[15px] leading-tight lg:text-[17px]">
        {plant.nickname}
      </Link>
      <div className="mt-0.5 flex flex-col text-[11px] leading-snug lg:flex-row lg:justify-between lg:gap-2 lg:text-xs">
        {plant.health && <span className={HEALTH_STATUS_TEXT[plant.health]}>{healthStatusPhrase(plant.health)}</span>}
        {plant.watering && <span className="text-subtle">{dueLabel(plant.watering.dueOn, today)}</span>}
      </div>
    </li>
  );
}

function ArchivedLink() {
  return (
    <Link href="/plants/archived" className="text-sm text-muted underline underline-offset-3">
      Archived Plants
    </Link>
  );
}

/** Mirrors the loaded layout so nothing jumps when the Plants arrive. */
function OverviewSkeleton() {
  return (
    <Loading label="Loading Plants…">
      <div className="mt-6 lg:mt-9">
        <Skeleton className="h-3 w-24 lg:mb-3.5" />
        <div className="mt-4 grid grid-cols-3 gap-3 lg:mt-5 lg:grid-cols-[repeat(3,12.5rem)] lg:gap-6">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="aspect-[4/5] w-full rounded-[3px]" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-8 lg:mt-11">
        <Skeleton className="h-3 w-32" />
        <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4 lg:mt-5 lg:grid-cols-6 lg:gap-x-5.5">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="aspect-[132/160] w-full rounded-xs" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}
