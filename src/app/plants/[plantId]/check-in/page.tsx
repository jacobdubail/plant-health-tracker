import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import { z } from "zod";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { ownerPhotoPrefix } from "@/server/photo-paths";
import { loadPlants } from "@/server/plants";
import { CheckInForm } from "./check-in-form";

export default function NewCheckInPage({ params }: PageProps<"/plants/[plantId]/check-in">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <Suspense fallback={<FormSkeleton label="Loading Plant…" fields={1} />}>
        <NewCheckIn params={params} />
      </Suspense>
    </main>
  );
}

async function NewCheckIn({ params }: Pick<PageProps<"/plants/[plantId]/check-in">, "params">) {
  const [{ plantId }, ownerId] = await Promise.all([params, requireOwnerPage()]);
  if (!z.uuid().safeParse(plantId).success) notFound();
  const {
    plants: [plant],
  } = await loadPlants(ownerId, { plantIds: [plantId], photos: false });
  if (!plant) notFound();

  return (
    <>
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Check in on {plant.nickname}</h1>
        <Link href={`/plants/${plant.id}`} className="text-sm text-muted underline">
          Cancel
        </Link>
      </header>
      <CheckInForm plantId={plant.id} photoPrefix={ownerPhotoPrefix(ownerId)} />
    </>
  );
}
