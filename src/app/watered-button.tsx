"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { logWateringResponseSchema } from "@/contracts/plants";

/**
 * Logs a Watering for today, then refreshes the server-rendered schedule. `pill` is a filled
 * button; `outline` is the quieter one on the Plant page (44px tall). Today's plates have
 * their own button in `today-waterings.tsx`.
 */
export function WateredButton({
  plantId,
  nickname,
  variant = "pill",
  className = "",
}: {
  plantId: string;
  nickname: string;
  variant?: "pill" | "outline";
  className?: string;
}) {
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

  const label = state === "error" ? `Retry logging Watering for ${nickname}` : `Log Watering for ${nickname}`;
  return (
    <button
      type="button"
      onClick={water}
      disabled={state === "saving"}
      aria-label={label}
      className={`rounded-full text-sm font-medium disabled:opacity-50 ${variant === "outline" ? "min-h-11 border border-muted px-4.5 text-foreground" : "bg-primary px-3 py-1.5 text-on-primary"} ${className}`}
    >
      {state === "saving" ? "Saving…" : state === "error" ? "Retry" : "Watered"}
    </button>
  );
}
