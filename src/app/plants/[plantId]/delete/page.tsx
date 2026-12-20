import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import { z } from "zod";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { loadPlants } from "@/server/plants";
import { DeletePlantForm } from "./delete-plant-form";

export default function DeletePlantPage({ params }: PageProps<"/plants/[plantId]/delete">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <Suspense fallback={<FormSkeleton label="Loading Plant…" fields={1} />}>
        <DeletePlant params={params} />
      </Suspense>
    </main>
  );
}

async function DeletePlant({ params }: Pick<PageProps<"/plants/[plantId]/delete">, "params">) {
  const [{ plantId }, ownerId] = await Promise.all([params, requireOwnerPage()]);
  if (!z.uuid().safeParse(plantId).success) notFound();
  const {
    plants: [plant],
  } = await loadPlants(ownerId, { plantIds: [plantId], status: "any", photos: false });
  if (!plant) notFound();
  // Only an Archived Plant can be deleted; archive it first from its page.
  if (!plant.archived) redirect(`/plants/${plant.id}`);

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Delete {plant.nickname}?</h1>
        <Link href={`/plants/${plant.id}`} className="text-sm text-muted underline">
          Cancel
        </Link>
      </header>
      <p className="text-muted">
        This removes every Check-in and photo, Health Assessment, Care Plan revision, Recommendation, Care Note and
        Watering for this Plant. It can&apos;t be undone.
      </p>
      <DeletePlantForm plantId={plant.id} nickname={plant.nickname} />
    </>
  );
}
