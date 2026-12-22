"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { CARE_NOTE_MAX_LENGTH, createCareNoteResponseSchema, type CreateCareNoteRequest } from "@/contracts/care";

/** Adds a free-text Care Note, then refreshes the list. */
export function CareNoteForm({ plantId }: { plantId: string }) {
  const router = useRouter();
  const id = useId();
  const [body, setBody] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");

  async function add() {
    if (!body.trim()) return;
    setState("saving");
    const request: CreateCareNoteRequest = { body };
    const response = await fetch(`/api/plants/${plantId}/care-notes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    }).catch(() => null);
    if (!response?.ok) {
      setState("error");
      return;
    }
    createCareNoteResponseSchema.parse(await response.json());
    setBody("");
    setState("idle");
    router.refresh();
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void add();
      }}
    >
      <label htmlFor={id} className="sr-only">
        New Care Note
      </label>
      <textarea
        id={id}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={CARE_NOTE_MAX_LENGTH}
        rows={2}
        placeholder="What did you do or notice?"
        className="rounded-xl border border-border-strong bg-background px-3 py-2 lg:rounded-none lg:border-0 lg:border-b lg:border-dashed lg:border-subtle lg:bg-transparent lg:px-0 lg:font-serif lg:text-[17px] lg:italic lg:placeholder:text-muted"
      />
      {state === "error" && (
        <p role="alert" className="text-sm text-danger">
          Couldn&apos;t save the note. Try again.
        </p>
      )}
      <button
        type="submit"
        disabled={state === "saving" || !body.trim()}
        className="self-start rounded-full bg-primary px-4 py-2 text-sm font-medium text-on-primary disabled:opacity-50"
      >
        {state === "saving" ? "Saving…" : "Add Care Note"}
      </button>
    </form>
  );
}
