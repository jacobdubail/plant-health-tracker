import Link from "next/link";
import { Suspense } from "react";
import { Loading, SectionSkeleton } from "@/components/skeleton";
import { Section } from "@/components/section";
import { timeZoneOptions } from "@/domain/time-zone";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { getOwnerSettings } from "@/server/owner-settings";
import { PushSettings } from "./push-settings";
import { WateringSettingsForm } from "./watering-settings-form";

export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <Link href="/" className="text-sm text-muted underline">
          Done
        </Link>
      </header>
      <Suspense fallback={<SettingsSkeleton />}>
        <OwnerSettings />
      </Suspense>
    </main>
  );
}

async function OwnerSettings() {
  const ownerId = await requireOwnerPage();
  const { wateringWeekdays, timezone } = await getOwnerSettings(ownerId);
  return (
    <>
      <Section title="Watering">
        <WateringSettingsForm
          wateringWeekdays={wateringWeekdays}
          timezone={timezone}
          timeZones={timeZoneOptions(timezone)}
        />
      </Section>
      <Section title="Notifications">
        <PushSettings vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      </Section>
    </>
  );
}

function SettingsSkeleton() {
  return (
    <Loading label="Loading settings…" className="flex flex-col gap-6">
      <SectionSkeleton lines={4} />
      <SectionSkeleton lines={2} />
    </Loading>
  );
}
