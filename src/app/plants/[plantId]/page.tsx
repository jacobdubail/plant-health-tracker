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
import { PhotoTimeline } from "./photo-timeline";
import { PlantHeader } from "./plant-header";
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

  // Archived Plants 404 for now; a read-only archived view comes with archiving.
  const [{ today, plants: [plant] }, history, [assessment, revisions, notes, openRecommendations, timeline]] = await Promise.all([
    loadPlants(ownerId, { plantIds: [plantId] }),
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

  // Phones: one column in the order below. Desktop: photo, Check-ins and comparison on the
  // left, the Health Assessment and care history on the right. The columns are `contents`
  // below `lg`, and `max-lg:order-*` restores the phone order across them.
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="contents lg:flex lg:flex-col lg:gap-6">
        <PlantHeader plant={plant} />
        <Link
          href={`/plants/${plant.id}/check-in`}
          className="rounded-full bg-green-700 px-5 py-3 text-center font-medium text-white"
        >
          New Check-in
        </Link>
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
            <OpenRecommendations plantId={plant.id} recommendations={openRecommendations} />
          </Section>
          <Section title="Care Notes">
            <CareNotes plantId={plant.id} notes={notes} />
          </Section>
          <Section title="Care Plan">
            <CarePlanHistory revisions={revisions} />
          </Section>
          <Section title="Watering history">
            <WateringHistory plant={plant} history={history} />
          </Section>
        </div>
      </div>
    </div>
  );
}

function nullIfNotFound(error: unknown): null {
  if (error instanceof PlantNotFoundError) return null;
  throw error;
}
