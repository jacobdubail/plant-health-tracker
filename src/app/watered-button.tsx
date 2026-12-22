"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DropIcon } from "@/components/icons";
import { logWateringResponseSchema } from "@/contracts/plants";

/**
 * Logs a Watering for today, then refreshes the server-rendered schedule. `pill` is a labeled
 * button; `outline` is the quieter labeled button on the Plant page (44px tall); `drop` is a
 * round icon button that sits on a Plant's photo (36px, 44px tap area).
 */
export function WateredButton({
  plantId,
  nickname,
  variant = "pill",
  className = "",
}: {
  plantId: string;
  nickname: string;
  variant?: "pill" | "outline" | "drop";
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
  if (variant === "drop") {
    return (
      <button
        type="button"
        onClick={water}
        disabled={state === "saving"}
        aria-label={label}
        title={state === "error" ? "Couldn't save. Tap to retry." : "Watered"}
        className={`grid size-9 place-items-center rounded-full shadow-md shadow-black/40 before:absolute before:-inset-1 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 ${state === "error" ? "bg-danger text-background" : "bg-foreground text-background"} ${className}`}
      >
        {state === "error" ? <span className="text-sm font-bold">!</span> : <DropIcon className={`size-3.5 ${state === "saving" ? "animate-pulse" : ""}`} />}
      </button>
    );
  }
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
