import { UserButton } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getOwnerDecision } from "@/server/auth/owner";
import { ensureOwnerSettings } from "@/server/owner-settings";
import { listPlants } from "@/server/plants";

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Plants</h1>
        <Suspense>
          <UserButton />
        </Suspense>
      </header>
      <Suspense fallback={<p className="text-zinc-500">Loading Plants…</p>}>
        <PlantGrid />
      </Suspense>
    </main>
  );
}

async function PlantGrid() {
  const decision = await getOwnerDecision();
  if (decision.kind === "signed-out") redirect("/sign-in");
  if (decision.kind === "forbidden") redirect("/not-authorized");

  await ensureOwnerSettings(decision.ownerId);
  const plants = await listPlants(decision.ownerId);

  if (plants.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-zinc-600">
        No Plants yet.
      </section>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {plants.map((plant) => (
        <li key={plant.id} className="rounded-2xl bg-white p-4 shadow-sm">
          {plant.nickname}
        </li>
      ))}
    </ul>
  );
}
