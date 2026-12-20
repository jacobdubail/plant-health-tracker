import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Section } from "@/components/section";
import { localDateIn } from "@/domain/local-date";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { careService } from "@/server/care";
import { checkInHistoryService } from "@/server/check-in-history";
import { getOwnerSettings } from "@/server/owner-settings";
import { carePlanHistory, latestAssessment } from "@/server/plant-history";
import { loadPlants } from "@/server/plants";
import { PlantNotFoundError, wateringService } from "@/server/waterings";
import { CareNotes } from "./care-notes";
import { CarePlanHistory } from "./care-plan-history";
import { Health } from "./health";
import { NextWatering } from "./next-watering";
import { OpenRecommendations } from "./open-recommendations";
import { formatDay } from "@/lib/due-label";
import { ArchivePlantButton, UnarchivePlantButton } from "./archive-buttons";
import { CareNoteForm } from "./care-note-form";
import { PhotoTimeline } from "./photo-timeline";
import { PlantHeader } from "./plant-header";
import { RecommendationActions } from "./recommendation-actions";
import { UndoWateringButton } from "./undo-watering-button";
import { WateringHistory } from "./watering-history";

export default function PlantPage({ params }: PageProps<"/plants/[plantId]">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8 lg:max-w-6xl">
      <nav>
        <Link href="/" className="text-sm text-zinc-600 underline">
          ← Plants
        </Link>
      </nav>
      <Suspense fallback={<p className="text-zinc-500">Loading Plant…</p>}>
        <PlantDetail params={params} />
      </Suspense>
    </main>
  );
}

async function PlantDetail({ params }: Pick<PageProps<"/plants/[plantId]">, "params">) {
  const [{ plantId }, ownerId] = await Promise.all([params, requireOwnerPage()]);
  if (!z.uuid().safeParse(plantId).success) notFound();

  // An Archived Plant's page is read-only history: no schedule, no Check-ins, no changes.
  const [{ today, plants: [plant] }, history, [assessment, revisions, notes, openRecommendations, timeline]] = await Promise.all([
    loadPlants(ownerId, { plantIds: [plantId], status: "any" }),
    wateringService()
      .history(ownerId, plantId)
      .catch(nullIfNotFound),
    getOwnerSettings(ownerId).then(({ timezone }) =>
      Promise.all([
        latestAssessment(ownerId, plantId, timezone),
        carePlanHistory(ownerId, plantId, timezone),
        careService()
          .careNotes(ownerId, plantId)
          .then((list) =>
            list.map((n) => ({ id: n.id, body: n.body, on: localDateIn(n.createdAt, timezone), recommendationTitle: n.recommendation?.title ?? null })),
          )
          .catch(nullIfNotFound),
        careService()
          .openRecommendations(ownerId, plantId)
          .then((list) =>
            list.map(({ id, title, detail, looksResolved, notes }) => ({
              id,
              title,
              detail,
              looksResolved,
              notes: notes.map((n) => ({ checkInId: n.checkInId, note: n.note, on: localDateIn(n.at, timezone) })),
            })),
          )
          .catch(nullIfNotFound),
        checkInHistoryService()
          .timeline(ownerId, plantId)
          .then((list) => list.map(({ takenAt, ...c }) => ({ ...c, takenOn: localDateIn(takenAt, timezone) })))
          .catch(nullIfNotFound),
      ]),
    ),
  ]);
  if (!plant || !history || !notes || !openRecommendations || !timeline) notFound();
  const active = !plant.archived;

  // Phones: one column in the order below. Desktop: photo, Check-ins and comparison on the
  // left, the Health Assessment and care history on the right. The columns are `contents`
  // below `lg`, and `max-lg:order-*` restores the phone order across them.
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        <PlantHeader plant={plant}>
          {active ? (
            <Link href={`/plants/${plant.id}/edit`} className="shrink-0 pt-1 text-sm text-zinc-600 underline">
              Edit
            </Link>
          ) : (
            <span className="shrink-0 rounded-full bg-zinc-200 px-2.5 py-0.5 text-xs font-medium text-zinc-800">Archived</span>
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
            <p className="text-zinc-600">Not on any schedule or reminder. Its history stays here.</p>
            <UnarchivePlantButton plantId={plant.id} />
            <Link href={`/plants/${plant.id}/delete`} className="self-start text-sm text-red-700 underline">
              Delete permanently
            </Link>
          </Section>
        )}
        <div className="flex flex-col max-lg:order-2">
          <Section title="Check-ins">
            <PhotoTimeline plantId={plant.id} checkIns={timeline} />
            {timeline.length >= 2 && (
              <Link href={`/plants/${plant.id}/compare`} className="self-start text-sm font-medium text-green-800 underline">
                Compare before and after
              </Link>
            )}
          </Section>
        </div>
      </div>
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        {assessment && (
          <div className="flex flex-col max-lg:order-1">
            <Section title="Health">
              <Health assessment={assessment} />
            </Section>
          </div>
        )}
        <div className="flex flex-col gap-6 max-lg:order-3">
          {plant.watering && (
            <Section title="Next Watering">
              <NextWatering plant={plant} watering={plant.watering} today={today} />
            </Section>
          )}
          <Section title="Recommendations">
            <OpenRecommendations
              recommendations={openRecommendations}
              actions={
                active ? (r) => <RecommendationActions plantId={plant.id} recommendationId={r.id} title={r.title} /> : undefined
              }
            />
          </Section>
          <Section title="Care Notes">
            <CareNotes notes={notes}>{active && <CareNoteForm plantId={plant.id} />}</CareNotes>
          </Section>
          <Section title="Care Plan">
            <CarePlanHistory revisions={revisions} />
          </Section>
          <Section title="Watering history">
            <WateringHistory
              history={history}
              undo={
                active
                  ? (w) => (
                      <UndoWateringButton plantId={plant.id} wateringId={w.id} label={`${plant.nickname} on ${formatDay(w.wateredOn)}`} />
                    )
                  : undefined
              }
            />
          </Section>
          {active && (
            <Section title="Archive">
              <p className="text-zinc-600">For a Plant that died or was given away. It leaves the schedule and reminders; its history stays. You can unarchive it.</p>
              <ArchivePlantButton plantId={plant.id} nickname={plant.nickname} />
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

function nullIfNotFound(error: unknown): null {
  if (error instanceof PlantNotFoundError) return null;
  throw error;
}
