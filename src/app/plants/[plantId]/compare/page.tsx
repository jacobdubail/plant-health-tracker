import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PhotoPageSkeleton } from "@/components/skeleton";
import { z } from "zod";
import { healthStatusLabel } from "@/components/health-status";
import { Section } from "@/components/section";
import type { HealthStatus } from "@/contracts/health";
import { localDateIn } from "@/domain/local-date";
import { comparePair } from "@/lib/compare-pair";
import { formatDay } from "@/lib/due-label";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { checkInHistoryService } from "@/server/check-in-history";
import { getOwnerSettings } from "@/server/owner-settings";
import { PlantNotFoundError } from "@/server/waterings";
import { Health } from "../health";
import { BeforeAfterSlider } from "./before-after-slider";

type Props = PageProps<"/plants/[plantId]/compare">;

export default function ComparePage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8 lg:max-w-6xl">
      <Suspense fallback={<PhotoPageSkeleton label="Loading Check-ins…" />}>
        <Compare params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const single = (value: string | string[] | undefined) => (typeof value === "string" ? value.toLowerCase() : undefined);

/** Any two of a Plant's Check-ins side by side; the picks live in the URL so each comparison is linkable. */
async function Compare({ params, searchParams }: Props) {
  const [{ plantId }, query, ownerId] = await Promise.all([params, searchParams, requireOwnerPage()]);
  if (!z.uuid().safeParse(plantId).success) notFound();

  const history = checkInHistoryService();
  const [timeline, { timezone }] = await Promise.all([
    history.timeline(ownerId, plantId).catch((error: unknown) => {
      if (error instanceof PlantNotFoundError) return null;
      throw error;
    }),
    getOwnerSettings(ownerId),
  ]);
  if (!timeline) notFound();

  const back = (text: string) => (
    <nav>
      <Link href={`/plants/${plantId}`} className="text-sm text-muted underline">
        ← {text}
      </Link>
    </nav>
  );
  const pair = comparePair(timeline, { before: single(query.before), after: single(query.after) });
  if (!pair) {
    return (
      <>
        {back("Back to Plant")}
        <h1 className="text-2xl font-semibold">Compare Check-ins</h1>
        <p className="text-muted">Comparing needs at least two Check-ins.</p>
      </>
    );
  }

  const [before, after] = await Promise.all([
    history.checkIn(ownerId, plantId, pair.before.id),
    history.checkIn(ownerId, plantId, pair.after.id),
  ]);
  const dayOf = (takenAt: Date) => localDateIn(takenAt, timezone);
  const label = (takenAt: Date) => formatDay(dayOf(takenAt));

  return (
    <>
      {back(after.plant.nickname)}
      <h1 className="text-2xl font-semibold">Compare Check-ins</h1>
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-4">
          <BeforeAfterSlider
            before={{ url: before.photo.full, focus: before.photo.focus, label: `Before · ${label(before.takenAt)}` }}
            after={{ url: after.photo.full, focus: after.photo.focus, label: `After · ${label(after.takenAt)}` }}
          />
          <form method="get" className="flex flex-wrap items-end gap-3">
            <CheckInSelect name="before" label="Before" selected={before.id} timeline={timeline} labelOf={label} />
            <CheckInSelect name="after" label="After" selected={after.id} timeline={timeline} labelOf={label} />
            <button type="submit" className="rounded-full bg-primary px-5 py-2 font-medium text-on-primary">
              Compare
            </button>
          </form>
        </div>
        <div className="flex flex-col gap-6">
          <Section title="Before">
            <Health assessment={{ ...before, takenOn: dayOf(before.takenAt) }} />
          </Section>
          <Section title="After">
            <Health assessment={{ ...after, takenOn: dayOf(after.takenAt) }} />
          </Section>
        </div>
      </div>
    </>
  );
}

function CheckInSelect({
  name,
  label,
  selected,
  timeline,
  labelOf,
}: {
  name: string;
  label: string;
  selected: string;
  timeline: { id: string; takenAt: Date; status: HealthStatus }[];
  labelOf: (takenAt: Date) => string;
}) {
  return (
    <label className="flex min-w-36 flex-1 flex-col gap-1 text-sm text-muted">
      {label}
      <select name={name} defaultValue={selected} className="rounded-lg border border-border-strong bg-background px-3 py-2 text-base text-foreground">
        {timeline.map((c) => (
          <option key={c.id} value={c.id}>
            {labelOf(c.takenAt)} · {healthStatusLabel(c.status)}
          </option>
        ))}
      </select>
    </label>
  );
}
