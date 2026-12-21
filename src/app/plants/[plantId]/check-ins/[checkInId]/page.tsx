import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PhotoPageSkeleton } from "@/components/skeleton";
import { z } from "zod";
import { localDateIn } from "@/domain/local-date";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { CheckInNotFoundError, checkInHistoryService } from "@/server/check-in-history";
import { getOwnerSettings } from "@/server/owner-settings";
import { Photo, PLANT_COLUMN_SIZES } from "@/components/photo";
import { Health } from "../../health";

export default function PastCheckInPage({ params }: PageProps<"/plants/[plantId]/check-ins/[checkInId]">) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <Suspense fallback={<PhotoPageSkeleton label="Loading Check-in…" />}>
        <PastCheckIn params={params} />
      </Suspense>
    </main>
  );
}

/** One past Check-in: its photo and the Health Assessment as it was written at the time. */
async function PastCheckIn({ params }: Pick<PageProps<"/plants/[plantId]/check-ins/[checkInId]">, "params">) {
  const [{ plantId, checkInId }, ownerId] = await Promise.all([params, requireOwnerPage()]);
  if (![plantId, checkInId].every((id) => z.uuid().safeParse(id).success)) notFound();

  const [checkIn, { timezone }] = await Promise.all([
    checkInHistoryService()
      .checkIn(ownerId, plantId, checkInId)
      .catch((error: unknown) => {
        if (error instanceof CheckInNotFoundError) return null;
        throw error;
      }),
    getOwnerSettings(ownerId),
  ]);
  if (!checkIn) notFound();

  return (
    <>
      <nav>
        <Link href={`/plants/${checkIn.plant.id}`} className="text-sm text-muted underline">
          ← {checkIn.plant.nickname}
        </Link>
      </nav>
      <Photo photo={checkIn.photo} size="responsive" sizes={PLANT_COLUMN_SIZES} priority className="aspect-square w-full rounded-2xl" />
      <Health assessment={{ ...checkIn, takenOn: localDateIn(checkIn.takenAt, timezone) }} />
    </>
  );
}
