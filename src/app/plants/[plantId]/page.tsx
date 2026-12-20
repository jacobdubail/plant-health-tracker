import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { loadPlants } from "@/server/plants";
import { PlantNotFoundError, wateringService } from "@/server/waterings";
import { NextWatering } from "./next-watering";
import { PlantHeader } from "./plant-header";
import { PlantSection } from "./plant-section";
import { WateringHistory } from "./watering-history";

export default function PlantPage({ params }: PageProps<"/plants/[plantId]">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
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
  const [{ today, plants: [plant] }, history] = await Promise.all([
    loadPlants(ownerId, { plantIds: [plantId] }),
    wateringService()
      .history(ownerId, plantId)
      .catch((error: unknown) => {
        if (error instanceof PlantNotFoundError) return null;
        throw error;
      }),
  ]);
  if (!plant || !history) notFound();

  return (
    <>
      <PlantHeader plant={plant} />
      {plant.watering && (
        <PlantSection title="Next Watering">
          <NextWatering plant={plant} watering={plant.watering} today={today} />
        </PlantSection>
      )}
      <PlantSection title="Watering history">
        <WateringHistory plant={plant} history={history} />
      </PlantSection>
    </>
  );
}
