import Link from "next/link";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/skeleton";
import { requireOwnerPage } from "@/server/auth/owner-page";
import { ownerPhotoPrefix } from "@/server/photo-paths";
import { AddPlantFlow } from "./add-plant-flow";

export default function AddPlantPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Add a Plant</h1>
        <Link href="/" className="text-sm text-muted underline">
          Cancel
        </Link>
      </header>
      <Suspense fallback={<FormSkeleton label="Loading…" fields={1} heading={false} />}>
        <OwnerAddPlantFlow />
      </Suspense>
    </main>
  );
}

async function OwnerAddPlantFlow() {
  const ownerId = await requireOwnerPage();
  return <AddPlantFlow photoPrefix={ownerPhotoPrefix(ownerId)} />;
}
