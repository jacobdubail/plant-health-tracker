"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { logWateringsResponseSchema, type LogWateringsRequest } from "@/contracts/waterings";

function tickedPlantIds(form: HTMLFormElement): string[] {
  return new FormData(form).getAll("plantId").map(String);
}

/**
 * Logs one Watering per ticked Plant in a single call, then returns to the Today view.
 * The rows are server-rendered `<li>`s holding `plantId` checkboxes.
 */
export function WateringForm({ total, children }: { total: number; children: ReactNode }) {
  const router = useRouter();
  const [ticked, setTicked] = useState(total);
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const plantIds = tickedPlantIds(event.currentTarget);
    if (plantIds.length === 0) return;

    setState("saving");
    const request: LogWateringsRequest = { plantIds };
    const response = await fetch("/api/waterings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    }).catch(() => null);
    if (!response?.ok) {
      setState("error");
      return;
    }
    logWateringsResponseSchema.parse(await response.json());
    router.replace("/");
  }

  return (
    <form onSubmit={submit} onChange={(e) => setTicked(tickedPlantIds(e.currentTarget).length)} className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y divide-border">{children}</ul>
      {state === "error" && (
        <p role="alert" className="text-sm text-danger">
          Couldn&apos;t log the Waterings. Try again; a day already logged won&apos;t be doubled.
        </p>
      )}
      <button
        type="submit"
        disabled={state === "saving" || ticked === 0}
        className="rounded-full bg-primary px-4 py-3 font-medium text-on-primary disabled:opacity-50"
      >
        {state === "saving" ? "Saving…" : `Log Watering for ${ticked} ${ticked === 1 ? "Plant" : "Plants"}`}
      </button>
    </form>
  );
}
