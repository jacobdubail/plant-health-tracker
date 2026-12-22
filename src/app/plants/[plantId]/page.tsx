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
  // Full bleed: the photo runs edge to edge on phones and fills the left column on desktop, so
  // the page has no padding of its own. The bottom padding keeps the floating New Check-in clear.
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col pb-28 lg:max-w-none lg:pb-0">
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

  // Field Journal: one reading column with no boxes. Phones: the photo on top, with the title
  // over its fade. Desktop: the photo is a sticky left column.
  return (
    <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
      <PhotoPlate
        photo={plant.photo}
        caption={
          <Suspense>
            <PlateCaption assessment={data.assessment} />
          </Suspense>
        }
        corner={
          active && (
            <Link href={`/plants/${plant.id}/edit`} className="py-1">
              Edit
            </Link>
          )
        }
      />
      <article className={ARTICLE}>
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
          <Section title="Next Watering" journal number={number("watering")}>
            <NextWatering plant={plant} watering={plant.watering} today={today} />
          </Section>
        )}
        <Section title="Recommendations" journal number={number("recommendations")}>
          <Suspense fallback={<SkeletonLines lines={2} />}>
            <Recommendations plantId={plant.id} active={active} recommendations={data.openRecommendations} />
          </Suspense>
        </Section>
        <Section title="Check-ins" journal number={number("check-ins")}>
          <Suspense fallback={<TimelineSkeleton />}>
            <CheckIns plantId={plant.id} timeline={data.timeline} />
          </Suspense>
        </Section>
        <div className={PAIR}>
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
        <Section title="Watering history" journal number={number("watering-history")}>
          <Suspense fallback={<SkeletonLines lines={3} />}>
            <WateringHistorySection plantId={plant.id} nickname={plant.nickname} active={active} history={data.wateringHistory} />
          </Suspense>
        </Section>
        {active && <ArchiveSection plantId={plant.id} nickname={plant.nickname} />}
      </article>
    </div>
  );
}

/** The reading column. Phones: pulled up over the photo's fade. */
const ARTICLE =
  "relative -mt-20 flex flex-col gap-9 px-5 sm:px-8 lg:mt-0 lg:max-w-[760px] lg:gap-14 lg:pt-18 lg:pr-18 lg:pb-30 lg:pl-12";
/** Care Notes and Care Plan: stacked on phones, side by side on desktop. */
const PAIR = "flex flex-col gap-9 lg:grid lg:grid-cols-2 lg:items-start lg:gap-12";

/** Roman numerals for the sections that are shown, in order; a missing one doesn't leave a gap. */
function sectionNumbers<K extends string>(keys: (K | false | null)[]) {
  const shown = keys.filter((k): k is K => Boolean(k));
  return (key: K) => romanNumeral(shown.indexOf(key) + 1);
}

/**
 * Growing Conditions kicker, serif nickname and italic Species, then New Check-in, the added
 * date and Edit. On phones New Check-in floats bottom-right and Edit sits on the photo.
 */
function PlantTitle({ plant, active }: { plant: PlantSummary; active: boolean }) {
  const kicker = growingConditionsLine(plant.growingConditions);
  const added = formatDay(plant.createdAt.slice(0, 10));
  return (
    <header className="flex flex-col gap-3 lg:gap-7">
      <div>
        {kicker && <p className="text-[11px] leading-normal font-semibold tracking-[0.16em] text-subtle uppercase lg:leading-none">{kicker}</p>}
        <h1 className="mt-2 font-serif text-[44px] leading-none font-normal tracking-[-0.02em] lg:mt-3.5 lg:text-[64px] lg:leading-[1.02]">
          {plant.nickname}
        </h1>
        <p className="mt-1.5 font-serif text-[17px] text-muted italic lg:mt-2 lg:text-xl">{plant.species.scientificName}</p>
      </div>
      <div className="flex items-center gap-5 text-[13px] text-subtle lg:text-sm lg:text-muted">
        {active ? (
          <Link
            href={`/plants/${plant.id}/check-in`}
            className="fixed right-5 bottom-[max(1.75rem,env(safe-area-inset-bottom))] z-10 rounded-full bg-primary px-5 py-3 text-[15px] font-semibold text-on-primary shadow-lg shadow-black/30 lg:static lg:bg-foreground lg:py-2.5 lg:text-background lg:shadow-none"
          >
            New Check-in
          </Link>
        ) : (
          <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-foreground">Archived</span>
        )}
        <span>Added {added}</span>
        {active && (
          <Link href={`/plants/${plant.id}/edit`} className="hidden underline lg:inline">
            Edit
          </Link>
        )}
      </div>
    </header>
  );
}

/** A closing line under the last section. */
function ArchiveSection({ plantId, nickname }: { plantId: string; nickname: string }) {
  return (
    <section
      aria-labelledby="archive-heading"
      className="flex flex-wrap items-baseline gap-x-1.5 gap-y-2 text-sm text-subtle lg:mt-4"
    >
      <h2 id="archive-heading" className="sr-only">
        Archive
      </h2>
      <p>Gave {nickname} away, or it didn&apos;t make it?</p>
      <ArchivePlantButton plantId={plantId} nickname={nickname} />
      <p>Its history stays.</p>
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
          className="self-start py-1 text-sm text-leaf underline underline-offset-3 lg:mt-1"
        >
          Compare before and after →
        </Link>
      )}
    </>
  );
}

async function HealthSection({ assessment }: { assessment: PlantPageData["assessment"] }) {
  const latest = await assessment;
  if (!latest) return null;
  // The lead under a hairline, with no visible heading of its own.
  return (
    <section aria-labelledby="health-heading" className="flex flex-col gap-3 border-t border-hairline pt-6 lg:pt-7">
      <h2 id="health-heading" className="sr-only">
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
        <div key={i} className="flex w-24 shrink-0 flex-col gap-1.5 lg:w-33">
          <Skeleton className="aspect-[132/160] w-24 rounded-xs lg:w-33" />
          <Skeleton className="h-3.5 w-full" />
        </div>
      ))}
    </div>
  );
}

/** Mirrors the loaded layout so nothing jumps when the Plant arrives. */
function PlantPageSkeleton() {
  return (
    <Loading label="Loading Plant…" className="flex flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
      <Skeleton className="aspect-[4/5] w-full rounded-none lg:aspect-auto lg:h-dvh" />
      <div className={ARTICLE}>
        <div className="flex flex-col gap-3 lg:gap-7">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-3 w-56 lg:w-64" />
            <Skeleton className="h-11 w-48 lg:h-16 lg:w-72" />
            <Skeleton className="h-5 w-40 lg:w-48" />
          </div>
          <Skeleton className="h-4 w-24 lg:h-11 lg:w-36 lg:rounded-full" />
        </div>
        <SectionSkeleton lines={4} journal />
        <SectionSkeleton lines={2} journal />
        <SectionSkeleton lines={2} journal />
        <SectionSkeleton journal>
          <TimelineSkeleton />
        </SectionSkeleton>
        <div className={PAIR}>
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
