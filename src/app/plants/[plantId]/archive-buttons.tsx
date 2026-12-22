"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { plantResponseSchema } from "@/contracts/plants";

function useSetArchived(plantId: string, action: "archive" | "unarchive") {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  async function run() {
    setState("saving");
    const response = await fetch(`/api/plants/${plantId}/${action}`, { method: "POST" }).catch(() => null);
    if (!response?.ok) {
      setState("error");
      return;
    }
    plantResponseSchema.parse(await response.json());
    setState("idle");
    router.refresh();
  }
  return { state, run };
}

/** Archiving is undoable, so one confirm step is enough. */
export function ArchivePlantButton({ plantId, nickname }: { plantId: string; nickname: string }) {
  const { state, run } = useSetArchived(plantId, "archive");
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className="self-start text-sm font-medium text-muted underline">
        Archive {nickname}
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={run}
        disabled={state === "saving"}
        className="rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
      >
        {state === "saving" ? "Archiving…" : "Yes, archive"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="text-sm text-muted underline">
        Cancel
      </button>
      {state === "error" && (
        <p role="alert" className="text-sm text-danger">
          Couldn&apos;t archive. Try again.
        </p>
      )}
    </div>
  );
}

export function UnarchivePlantButton({ plantId }: { plantId: string }) {
  const { state, run } = useSetArchived(plantId, "unarchive");
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={run}
        disabled={state === "saving"}
        className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-on-primary disabled:opacity-50"
      >
        {state === "saving" ? "Restoring…" : "Unarchive"}
      </button>
      {state === "error" && (
        <p role="alert" className="text-sm text-danger">
          Couldn&apos;t unarchive. Try again.
        </p>
      )}
    </div>
  );
}
