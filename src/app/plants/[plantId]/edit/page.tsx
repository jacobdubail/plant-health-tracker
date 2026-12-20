import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import { z } from "zod";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { plantDetailsService } from "@/server/plant-details";
import { PlantNotFoundError } from "@/server/waterings";
import { EditPlantForm } from "./edit-plant-form";

export default function EditPlantPage({ params }: PageProps<"/plants/[plantId]/edit">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <Suspense fallback={<FormSkeleton label="Loading Plant…" fields={4} />}>
        <EditPlant params={params} />
      </Suspense>
    </main>
  );
}

async function EditPlant({ params }: Pick<PageProps<"/plants/[plantId]/edit">, "params">) {
  const [{ plantId }, ownerId] = await Promise.all([params, requireOwnerPage()]);
  if (!z.uuid().safeParse(plantId).success) notFound();
  const plant = await plantDetailsService()
    .details(ownerId, plantId)
    .catch((error: unknown) => {
      if (error instanceof PlantNotFoundError) notFound();
      throw error;
    });

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Edit {plant.nickname}</h1>
        <Link href={`/plants/${plant.id}`} className="text-sm text-muted underline">
          Cancel
        </Link>
      </header>
      <EditPlantForm plant={plant} />
    </>
  );
}
