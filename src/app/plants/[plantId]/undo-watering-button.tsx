"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { undoWateringResponseSchema } from "@/contracts/waterings";

/** Asks to confirm, deletes the Watering, then refreshes so the next due date is recomputed. */
export function UndoWateringButton({ plantId, wateringId, label }: { plantId: string; wateringId: string; label: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "confirming" | "deleting" | "error">("idle");

  async function undo() {
    setState("deleting");
    const response = await fetch(`/api/plants/${plantId}/waterings/${wateringId}`, { method: "DELETE" }).catch(() => null);
    if (!response?.ok) {
      setState("error");
      return;
    }
    undoWateringResponseSchema.parse(await response.json());
    router.refresh();
  }

  if (state === "idle") {
    return (
      <button
        type="button"
        onClick={() => setState("confirming")}
        aria-label={`Undo Watering: ${label}`}
        className="text-sm text-zinc-600 underline"
      >
        Undo
      </button>
    );
  }

  return (
    <span className="flex items-center gap-2" role="group" aria-label={`Undo Watering: ${label}?`}>
      <span className="text-sm text-zinc-600">{state === "error" ? "Couldn't undo." : "Undo?"}</span>
      <button
        type="button"
        onClick={undo}
        disabled={state === "deleting"}
        className="rounded-full bg-red-700 px-3 py-1 text-sm font-medium text-white disabled:opacity-50"
      >
        {state === "deleting" ? "Undoing…" : state === "error" ? "Retry" : "Yes, undo"}
      </button>
      <button type="button" onClick={() => setState("idle")} disabled={state === "deleting"} className="text-sm text-zinc-600 underline">
        Cancel
      </button>
    </span>
  );
}
