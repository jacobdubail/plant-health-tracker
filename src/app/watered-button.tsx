"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { logWateringResponseSchema } from "@/contracts/plants";

/** Logs a Watering for today, then refreshes the server-rendered schedule. */
export function WateredButton({ plantId, nickname, className = "" }: { plantId: string; nickname: string; className?: string }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");

  async function water() {
    setState("saving");
    const response = await fetch(`/api/plants/${plantId}/waterings`, { method: "POST" }).catch(() => null);
    if (!response?.ok) {
      setState("error");
      return;
    }
    logWateringResponseSchema.parse(await response.json());
    setState("idle");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={water}
      disabled={state === "saving"}
      aria-label={`Log Watering for ${nickname}`}
      className={`rounded-full bg-sky-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50 ${className}`}
    >
      {state === "saving" ? "Saving…" : state === "error" ? "Retry" : "Watered"}
    </button>
  );
}
