import Link from "next/link";
import { Suspense } from "react";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { PushSettings } from "./push-settings";

export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <Link href="/" className="text-sm text-zinc-600 underline">
          Done
        </Link>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <OwnerSettings />
      </Suspense>
    </main>
  );
}

async function OwnerSettings() {
  await requireOwnerPage();
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="font-medium">Notifications</h2>
      <PushSettings vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
    </section>
  );
}
