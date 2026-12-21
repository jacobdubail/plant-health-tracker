import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Section } from "@/components/section";
import { Loading, SectionSkeleton, Skeleton, SkeletonLines } from "@/components/skeleton";
import { localDateIn } from "@/domain/local-date";
import { formatDay } from "@/lib/due-label";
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
import { PlantHeader } from "./plant-header";
import { RecommendationActions } from "./recommendation-actions";
import { UndoWateringButton } from "./undo-watering-button";
import { WateringHistory } from "./watering-history";

export default function PlantPage({ params }: PageProps<"/plants/[plantId]">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8 lg:max-w-6xl">
      <nav>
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

  // Phones: one column in the order below. Desktop: photo, Check-ins and comparison on the
  // left, the Health Assessment and care history on the right. The columns are `contents`
  // below `lg`, and `max-lg:order-*` restores the phone order across them.
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        <PlantHeader plant={plant}>
          {active ? (
            <Link href={`/plants/${plant.id}/edit`} className="shrink-0 pt-1 text-sm text-muted underline">
              Edit
            </Link>
          ) : (
            <span className="shrink-0 rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-foreground">Archived</span>
          )}
        </PlantHeader>
        {active ? (
          <Link
            href={`/plants/${plant.id}/check-in`}
            className="rounded-full bg-green-700 px-5 py-3 text-center font-medium text-white"
          >
            New Check-in
          </Link>
        ) : (
          <Section title="Archived">
            <p className="text-muted">Not on any schedule or reminder. Its history stays here.</p>
            <UnarchivePlantButton plantId={plant.id} />
            <Link href={`/plants/${plant.id}/delete`} className="self-start text-sm text-danger underline">
              Delete permanently
            </Link>
          </Section>
        )}
        <div className="flex flex-col max-lg:order-2">
          <Section title="Check-ins">
            <Suspense fallback={<TimelineSkeleton />}>
              <CheckIns plantId={plant.id} timeline={data.timeline} />
            </Suspense>
          </Section>
        </div>
      </div>
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        <Suspense
          fallback={
            <div className="flex flex-col max-lg:order-1">
              <SectionSkeleton lines={4} />
            </div>
          }
        >
          <HealthSection assessment={data.assessment} />
        </Suspense>
        <div className="flex flex-col gap-6 max-lg:order-3">
          {plant.watering && (
            <Section title="Next Watering">
              <NextWatering plant={plant} watering={plant.watering} today={today} />
            </Section>
          )}
          <Section title="Recommendations">
            <Suspense fallback={<SkeletonLines lines={2} />}>
              <Recommendations plantId={plant.id} active={active} recommendations={data.openRecommendations} />
            </Suspense>
          </Section>
          <Section title="Care Notes">
            <Suspense fallback={<SkeletonLines lines={2} />}>
              <CareNotesSection plantId={plant.id} active={active} notes={data.notes} />
            </Suspense>
          </Section>
          <Section title="Care Plan">
            <Suspense fallback={<SkeletonLines lines={2} />}>
              <CarePlanSection revisions={data.revisions} />
            </Suspense>
          </Section>
          <Section title="Watering history">
            <Suspense fallback={<SkeletonLines lines={3} />}>
              <WateringHistorySection
                plantId={plant.id}
                nickname={plant.nickname}
                active={active}
                history={data.wateringHistory}
              />
            </Suspense>
          </Section>
          {active && (
            <Section title="Archive">
              <p className="text-muted">For a Plant that died or was given away. It leaves the schedule and reminders; its history stays. You can unarchive it.</p>
              <ArchivePlantButton plantId={plant.id} nickname={plant.nickname} />
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

async function CheckIns({ plantId, timeline }: { plantId: string; timeline: PlantPageData["timeline"] }) {
  const checkIns = await required(timeline);
  return (
    <>
      <PhotoTimeline plantId={plantId} checkIns={checkIns} />
      {checkIns.length >= 2 && (
        <Link href={`/plants/${plantId}/compare`} className="self-start text-sm font-medium text-accent underline">
          Compare before and after
        </Link>
      )}
    </>
  );
}

async function HealthSection({ assessment }: { assessment: PlantPageData["assessment"] }) {
  const latest = await assessment;
  if (!latest) return null;
  return (
    <div className="flex flex-col max-lg:order-1">
      <Section title="Health">
        <Health assessment={latest} />
      </Section>
    </div>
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
        <div key={i} className="flex w-28 shrink-0 flex-col gap-1.5">
          <Skeleton className="aspect-square w-28 rounded-xl" />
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
    <Loading label="Loading Plant…" className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        <div className="flex flex-col gap-3">
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-5 w-36" />
        </div>
        <Skeleton className="h-12 w-full rounded-full" />
        <div className="max-lg:order-2">
          <SectionSkeleton>
            <TimelineSkeleton />
          </SectionSkeleton>
        </div>
      </div>
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        <div className="max-lg:order-1">
          <SectionSkeleton lines={4} />
        </div>
        <div className="flex flex-col gap-6 max-lg:order-3">
          <SectionSkeleton lines={2} />
          <SectionSkeleton lines={2} />
          <SectionSkeleton lines={2} />
        </div>
      </div>
    </Loading>
  );
}

function nullIfNotFound(error: unknown): null {
  if (error instanceof PlantNotFoundError) return null;
  throw error;
}
