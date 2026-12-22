import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Section } from "@/components/section";
import { Loading, SectionSkeleton, Skeleton, SkeletonLines } from "@/components/skeleton";
import { growingConditionsLine } from "@/contracts/growing-conditions";
import type { PlantSummary } from "@/contracts/plants";
import { localDateIn } from "@/domain/local-date";
import { formatDay } from "@/lib/due-label";
import { romanNumeral } from "@/lib/roman-numeral";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { cachedCareService } from "@/server/care";
import { checkInHistoryService } from "@/server/check-in-history";
import { getOwnerSettings } from "@/server/owner-settings";
import { carePlanHistory, latestAssessment } from "@/server/plant-history";
import { loadPlants } from "@/server/plants";
import { cachedWateringService, PlantNotFoundError } from "@/server/waterings";
import { ArchivePlantButton, UnarchivePlantButton } from "./archive-buttons";
import { CareNoteForm } from "./care-note-form";
import { CareNotes } from "./care-notes";
import { CarePlanHistory } from "./care-plan-history";
import { Health } from "./health";
import { NextWatering } from "./next-watering";
import { OpenRecommendations } from "./open-recommendations";
import { PhotoTimeline } from "./photo-timeline";
import { PhotoPlate } from "./photo-plate";
import { RecommendationActions } from "./recommendation-actions";
import { UndoWateringButton } from "./undo-watering-button";
import { WateringHistory } from "./watering-history";

export default function PlantPage({ params }: PageProps<"/plants/[plantId]">) {
  // Desktop is full bleed: the photo fills the left column, so the page drops its padding.
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8 lg:max-w-none lg:p-0">
      <nav className="lg:hidden">
        <Link href="/" className="text-sm text-muted underline">
          ← Plants
        </Link>
      </nav>
      <Suspense fallback={<PlantPageSkeleton />}>
        <PlantDetail params={params} />
      </Suspense>
    </main>
  );
}

/** Starts every query for the page at once, so no section waits on another. */
function loadPlantPage(ownerId: string, plantId: string) {
  const timezone = getOwnerSettings(ownerId).then((s) => s.timezone);
  const care = cachedCareService();
  const careNotes = care
    .careNotes(ownerId, plantId)
    .catch(nullIfNotFound);
  const openRecommendations = care
    .openRecommendations(ownerId, plantId)
    .catch(nullIfNotFound);
  const timeline = checkInHistoryService()
    .timeline(ownerId, plantId)
    .catch(nullIfNotFound);
  return {
    plant: loadPlants(ownerId, { plantIds: [plantId], status: "any" }),
    wateringHistory: cachedWateringService().history(ownerId, plantId).catch(nullIfNotFound),
    assessment: timezone.then((tz) => latestAssessment(ownerId, plantId, tz)),
    revisions: timezone.then((tz) => carePlanHistory(ownerId, plantId, tz)),
    notes: Promise.all([careNotes, timezone]).then(([list, tz]) =>
      list?.map((n) => ({ id: n.id, body: n.body, on: localDateIn(n.createdAt, tz), recommendationTitle: n.recommendation?.title ?? null })),
    ),
    openRecommendations: Promise.all([openRecommendations, timezone]).then(([list, tz]) =>
      list?.map(({ id, title, detail, looksResolved, notes }) => ({
        id,
        title,
        detail,
        looksResolved,
        notes: notes.map((n) => ({ checkInId: n.checkInId, note: n.note, on: localDateIn(n.at, tz) })),
      })),
    ),
    timeline: Promise.all([timeline, timezone]).then(([list, tz]) =>
      list?.map(({ takenAt, ...c }) => ({ ...c, takenOn: localDateIn(takenAt, tz) })),
    ),
  };
}

type PlantPageData = ReturnType<typeof loadPlantPage>;

/** Awaits a section's data; a Plant that vanished mid-request 404s the page. */
async function required<T>(promise: Promise<T | null | undefined>): Promise<T> {
  const value = await promise;
  if (value == null) notFound();
  return value;
}

async function PlantDetail({ params }: Pick<PageProps<"/plants/[plantId]">, "params">) {
  const [{ plantId }, ownerId] = await Promise.all([params, requireOwnerPage()]);
  if (!z.uuid().safeParse(plantId).success) notFound();

  const data = loadPlantPage(ownerId, plantId);
  // Sections await their own promises; mark them handled so a 404 here leaves no unhandled rejection.
  for (const p of Object.values(data)) p.catch(() => {});

  // The header and layout need the Plant; every other section streams in on its own.
  const {
    today,
    plants: [plant],
  } = await data.plant;
  if (!plant) notFound();
  // An Archived Plant's page is read-only history: no schedule, no Check-ins, no changes.
  const active = !plant.archived;

  const number = sectionNumbers([plant.watering && "watering", "recommendations", "check-ins", "care-notes", "care-plan", "watering-history"]);

  // Desktop ("Field Journal"): the photo is a sticky left column; one reading column on the
  // right with no boxes. Phones: one column of cards, with Check-ins right after the Health
  // Assessment; `max-lg:order-1` moves the later sections below them.
  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-0">
      <PhotoPlate
        photo={plant.photo}
        caption={
          <Suspense>
            <PlateCaption assessment={data.assessment} />
          </Suspense>
        }
      />
      <article className="flex flex-col gap-6 lg:max-w-[760px] lg:gap-14 lg:pt-18 lg:pr-18 lg:pb-30 lg:pl-12">
        <PlantTitle plant={plant} active={active} />
        {!active && (
          <Section title="Archived" journal>
            <p className="text-muted">Not on any schedule or reminder. Its history stays here.</p>
            <UnarchivePlantButton plantId={plant.id} />
            <Link href={`/plants/${plant.id}/delete`} className="self-start text-sm text-danger underline">
              Delete permanently
            </Link>
          </Section>
        )}
        <Suspense fallback={<SectionSkeleton lines={4} journal />}>
          <HealthSection assessment={data.assessment} />
        </Suspense>
        {plant.watering && (
          <div className="flex flex-col max-lg:order-1">
            <Section title="Next Watering" journal number={number("watering")}>
              <NextWatering plant={plant} watering={plant.watering} today={today} />
            </Section>
          </div>
        )}
        <div className="flex flex-col max-lg:order-1">
          <Section title="Recommendations" journal number={number("recommendations")}>
            <Suspense fallback={<SkeletonLines lines={2} />}>
              <Recommendations plantId={plant.id} active={active} recommendations={data.openRecommendations} />
            </Suspense>
          </Section>
        </div>
        <Section title="Check-ins" journal number={number("check-ins")}>
          <Suspense fallback={<TimelineSkeleton />}>
            <CheckIns plantId={plant.id} timeline={data.timeline} />
          </Suspense>
        </Section>
        <div className="flex flex-col gap-6 max-lg:order-1 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12">
          <Section title="Care Notes" journal number={number("care-notes")}>
            <Suspense fallback={<SkeletonLines lines={2} />}>
              <CareNotesSection plantId={plant.id} active={active} notes={data.notes} />
            </Suspense>
          </Section>
          <Section title="Care Plan" journal number={number("care-plan")}>
            <Suspense fallback={<SkeletonLines lines={2} />}>
              <CarePlanSection revisions={data.revisions} />
            </Suspense>
          </Section>
        </div>
        <div className="flex flex-col max-lg:order-1">
          <Section title="Watering history" journal number={number("watering-history")}>
            <Suspense fallback={<SkeletonLines lines={3} />}>
              <WateringHistorySection
                plantId={plant.id}
                nickname={plant.nickname}
                active={active}
                history={data.wateringHistory}
              />
            </Suspense>
          </Section>
        </div>
        {active && (
          <div className="flex flex-col max-lg:order-1 lg:mt-4">
            <ArchiveSection plantId={plant.id} nickname={plant.nickname} />
          </div>
        )}
      </article>
    </div>
  );
}

/** Roman numerals for the sections that are shown, in order; a missing one doesn't leave a gap. */
function sectionNumbers<K extends string>(keys: (K | false | null)[]) {
  const shown = keys.filter((k): k is K => Boolean(k));
  return (key: K) => romanNumeral(shown.indexOf(key) + 1);
}

/** Nickname and Species. Desktop adds a Growing Conditions kicker and puts New Check-in, the added date and Edit in one row. */
function PlantTitle({ plant, active }: { plant: PlantSummary; active: boolean }) {
  const kicker = growingConditionsLine(plant.growingConditions);
  const added = formatDay(plant.createdAt.slice(0, 10));
  const archivedBadge = <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-foreground">Archived</span>;
  return (
    <header className="flex flex-col gap-6 lg:gap-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          {kicker && <p className="hidden text-[11px] leading-none font-semibold tracking-[0.16em] text-subtle uppercase lg:block">{kicker}</p>}
          <h1 className="text-2xl font-semibold lg:mt-3.5 lg:font-serif lg:text-[64px] lg:leading-[1.02] lg:font-normal lg:tracking-[-0.02em]">
            {plant.nickname}
          </h1>
          <p className="text-muted italic lg:mt-2 lg:font-serif lg:text-xl">{plant.species.scientificName}</p>
        </div>
        <div className="shrink-0 pt-1 lg:hidden">
          {active ? (
            <Link href={`/plants/${plant.id}/edit`} className="text-sm text-muted underline">
              Edit
            </Link>
          ) : (
            archivedBadge
          )}
        </div>
      </div>
      {active ? (
        <div className="flex flex-col lg:flex-row lg:items-center lg:gap-5 lg:text-sm lg:text-muted">
          <Link
            href={`/plants/${plant.id}/check-in`}
            className="rounded-full bg-primary px-5 py-3 text-center font-medium text-on-primary lg:bg-foreground lg:py-2.5 lg:text-[15px] lg:font-semibold lg:text-background"
          >
            New Check-in
          </Link>
          <span className="hidden lg:inline">Added {added}</span>
          <Link href={`/plants/${plant.id}/edit`} className="hidden underline lg:inline">
            Edit
          </Link>
        </div>
      ) : (
        <div className="hidden items-center gap-5 text-sm text-muted lg:flex">
          {archivedBadge}
          <span>Added {added}</span>
        </div>
      )}
    </header>
  );
}

/** Mobile: a card. Desktop: a closing line under the last section. */
function ArchiveSection({ plantId, nickname }: { plantId: string; nickname: string }) {
  return (
    <section
      aria-labelledby="archive-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-6 lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-1.5 lg:gap-y-2 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:text-sm lg:text-subtle"
    >
      <h2 id="archive-heading" className="text-lg font-semibold lg:sr-only">
        Archive
      </h2>
      <p className="text-muted lg:hidden">
        For a Plant that died or was given away. It leaves the schedule and reminders; its history stays. You can unarchive it.
      </p>
      <p className="hidden lg:inline">Gave {nickname} away, or it didn&apos;t make it?</p>
      <ArchivePlantButton plantId={plantId} nickname={nickname} />
      <p className="hidden lg:inline">Its history stays.</p>
    </section>
  );
}

async function PlateCaption({ assessment }: { assessment: PlantPageData["assessment"] }) {
  const latest = await assessment;
  return latest ? <>Check-in, {formatDay(latest.takenOn)}</> : null;
}

async function CheckIns({ plantId, timeline }: { plantId: string; timeline: PlantPageData["timeline"] }) {
  const checkIns = await required(timeline);
  return (
    <>
      <PhotoTimeline plantId={plantId} checkIns={checkIns} />
      {checkIns.length >= 2 && (
        <Link
          href={`/plants/${plantId}/compare`}
          className="self-start text-sm font-medium text-accent underline lg:mt-1 lg:font-normal lg:text-leaf lg:underline-offset-3"
        >
          Compare before and after<span className="hidden lg:inline"> →</span>
        </Link>
      )}
    </>
  );
}

async function HealthSection({ assessment }: { assessment: PlantPageData["assessment"] }) {
  const latest = await assessment;
  if (!latest) return null;
  // Desktop: the lead under a hairline, with no heading of its own; phones: a card.
  return (
    <section
      aria-labelledby="health-heading"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-6 lg:rounded-none lg:border-0 lg:border-t lg:border-hairline lg:bg-transparent lg:p-0 lg:pt-7"
    >
      <h2 id="health-heading" className="text-lg font-semibold lg:sr-only">
        Health
      </h2>
      <Health assessment={latest} lead />
    </section>
  );
}

async function Recommendations({
  plantId,
  active,
  recommendations,
}: {
  plantId: string;
  active: boolean;
  recommendations: PlantPageData["openRecommendations"];
}) {
  return (
    <OpenRecommendations
      recommendations={await required(recommendations)}
      actions={active ? (r) => <RecommendationActions plantId={plantId} recommendationId={r.id} title={r.title} /> : undefined}
    />
  );
}

async function CareNotesSection({ plantId, active, notes }: { plantId: string; active: boolean; notes: PlantPageData["notes"] }) {
  return <CareNotes notes={await required(notes)}>{active && <CareNoteForm plantId={plantId} />}</CareNotes>;
}

async function CarePlanSection({ revisions }: { revisions: PlantPageData["revisions"] }) {
  return <CarePlanHistory revisions={await revisions} />;
}

async function WateringHistorySection({
  plantId,
  nickname,
  active,
  history,
}: {
  plantId: string;
  nickname: string;
  active: boolean;
  history: PlantPageData["wateringHistory"];
}) {
  return (
    <WateringHistory
      history={await required(history)}
      undo={
        active
          ? (w) => <UndoWateringButton plantId={plantId} wateringId={w.id} label={`${nickname} on ${formatDay(w.wateredOn)}`} />
          : undefined
      }
    />
  );
}

function TimelineSkeleton() {
  return (
    <div aria-hidden className="flex gap-3 overflow-hidden pb-2">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex w-28 shrink-0 flex-col gap-1.5 lg:w-33">
          <Skeleton className="aspect-square w-28 rounded-xl lg:aspect-[132/160] lg:w-33 lg:rounded-xs" />
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Mirrors the loaded layout so nothing jumps when the Plant arrives. */
function PlantPageSkeleton() {
  return (
    <Loading
      label="Loading Plant…"
      className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-0"
    >
      <Skeleton className="aspect-square w-full rounded-2xl lg:aspect-auto lg:h-dvh lg:rounded-none" />
      <div className="flex flex-col gap-6 lg:max-w-[760px] lg:gap-14 lg:pt-18 lg:pr-18 lg:pb-30 lg:pl-12">
        <div className="flex flex-col gap-6 lg:gap-7">
          <div className="flex flex-col gap-3">
            <Skeleton className="hidden h-3 w-64 lg:block" />
            <Skeleton className="h-8 w-48 lg:h-16 lg:w-72" />
            <Skeleton className="h-5 w-36 lg:w-48" />
          </div>
          <Skeleton className="h-12 w-full rounded-full lg:h-11 lg:w-36" />
        </div>
        <SectionSkeleton lines={4} journal />
        <div className="flex flex-col max-lg:order-1">
          <SectionSkeleton lines={2} journal />
        </div>
        <div className="flex flex-col max-lg:order-1">
          <SectionSkeleton lines={2} journal />
        </div>
        <SectionSkeleton journal>
          <TimelineSkeleton />
        </SectionSkeleton>
        <div className="flex flex-col gap-6 max-lg:order-1 lg:grid lg:grid-cols-2 lg:gap-12">
          <SectionSkeleton lines={2} journal />
          <SectionSkeleton lines={2} journal />
        </div>
      </div>
    </Loading>
  );
}

function nullIfNotFound(error: unknown): null {
  if (error instanceof PlantNotFoundError) return null;
  throw error;
}
