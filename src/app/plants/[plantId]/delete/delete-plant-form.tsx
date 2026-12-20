"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { deletePlantResponseSchema, type DeletePlantRequest } from "@/contracts/plants";

/** Enabled only once the nickname is typed exactly; the server checks it again. */
export function DeletePlantForm({ plantId, nickname }: { plantId: string; nickname: string }) {
  const router = useRouter();
  const inputId = useId();
  const [typed, setTyped] = useState("");
  const [state, setState] = useState<"idle" | "deleting" | "error">("idle");
  const confirmed = typed.trim() === nickname.trim();

  async function remove() {
    setState("deleting");
    const request: DeletePlantRequest = { confirmNickname: typed };
    const response = await fetch(`/api/plants/${plantId}`, {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    }).catch(() => null);
    if (!response?.ok) {
      setState("error");
      return;
    }
    deletePlantResponseSchema.parse(await response.json());
    router.replace("/plants/archived");
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (confirmed) void remove();
      }}
    >
      <label htmlFor={inputId} className="flex flex-col gap-1">
        <span className="font-medium">
          Type <span className="font-semibold">{nickname}</span> to confirm
        </span>
        <input
          id={inputId}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="rounded-xl border border-border-strong bg-background px-3 py-2"
        />
      </label>
      {state === "error" && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200">
          Couldn&apos;t delete the Plant. Nothing was removed from its history; try again.
        </p>
      )}
      <button
        type="submit"
        disabled={!confirmed || state === "deleting"}
        className="rounded-full bg-red-700 px-5 py-3 font-medium text-white disabled:opacity-50"
      >
        {state === "deleting" ? "Deleting…" : "Delete permanently"}
      </button>
    </form>
  );
}
