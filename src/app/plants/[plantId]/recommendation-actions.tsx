"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { CARE_NOTE_MAX_LENGTH, closeRecommendationResponseSchema, type CompleteRecommendationRequest } from "@/contracts/care";

type State = "idle" | "completing" | "dismissing" | "saving" | "error";

/** Done (with an optional Care Note) or Dismiss; both take it off the open list. */
export function RecommendationActions({ plantId, recommendationId, title }: { plantId: string; recommendationId: string; title: string }) {
  const router = useRouter();
  const noteId = useId();
  const [state, setState] = useState<State>("idle");
  const [note, setNote] = useState("");

  async function close(action: "done" | "dismiss") {
    setState("saving");
    const request: CompleteRecommendationRequest = action === "done" && note.trim() ? { note } : {};
    const response = await fetch(`/api/plants/${plantId}/recommendations/${recommendationId}/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    }).catch(() => null);
    // 404 means it was already closed elsewhere; refreshing shows the current list either way.
    if (!response || (!response.ok && response.status !== 404)) {
      setState("error");
      return;
    }
    if (response.ok) closeRecommendationResponseSchema.parse(await response.json());
    router.refresh();
  }

  const link = "text-sm text-muted underline";
  const primary = "rounded-full bg-primary px-3 py-1 text-sm font-medium text-on-primary disabled:opacity-50";

  if (state === "idle") {
    return (
      <div className="flex gap-4">
        {/* Desktop (Field Journal): quiet text links instead of a filled button. */}
        <button
          type="button"
          onClick={() => setState("completing")}
          className={`${primary} lg:bg-transparent lg:p-0 lg:font-normal lg:text-foreground lg:underline lg:underline-offset-3`}
          aria-label={`Mark done: ${title}`}
        >
          <span className="hidden lg:inline">Mark d</span>
          <span className="lg:hidden">D</span>one
        </button>
        <button
          type="button"
          onClick={() => setState("dismissing")}
          className={`${link} lg:text-subtle lg:underline-offset-3`}
          aria-label={`Dismiss: ${title}`}
        >
          Dismiss
        </button>
      </div>
    );
  }

  if (state === "dismissing") {
    return (
      <div className="flex items-center gap-3" role="group" aria-label={`Dismiss ${title}?`}>
        <span className="text-sm text-muted">Dismiss it?</span>
        <button type="button" onClick={() => close("dismiss")} className={primary}>
          Yes, dismiss
        </button>
        <button type="button" onClick={() => setState("idle")} className={link}>
          Cancel
        </button>
      </div>
    );
  }

  const saving = state === "saving";
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void close("done");
      }}
    >
      <label htmlFor={noteId} className="text-sm font-medium">
        Care Note (optional)
      </label>
      <textarea
        id={noteId}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={CARE_NOTE_MAX_LENGTH}
        rows={2}
        placeholder="e.g. Repotted into a 6in terracotta pot"
        className="rounded-xl border border-border-strong bg-background px-3 py-2"
      />
      {state === "error" && (
        <p role="alert" className="text-sm text-danger">
          Couldn&apos;t save. Try again.
        </p>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" disabled={saving} className={primary}>
          {saving ? "Saving…" : "Mark done"}
        </button>
        <button type="button" disabled={saving} onClick={() => setState("idle")} className={link}>
          Cancel
        </button>
      </div>
    </form>
  );
}
