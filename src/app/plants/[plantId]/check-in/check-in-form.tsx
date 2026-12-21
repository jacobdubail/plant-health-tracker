"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "@/components/photo-picker";
import { RetakePrompt } from "@/components/retake-prompt";
import { createCheckInResponseSchema, type CreateCheckInRequest } from "@/contracts/check-ins";
import { photoRejectionSchema, type PhotoRejection } from "@/contracts/health";
import { uploadPhoto } from "@/lib/upload-photo";

type State =
  | { kind: "pick"; error?: string }
  | { kind: "working"; message: string }
  | { kind: "retake"; rejection: PhotoRejection; previewUrl: string };

/** Pick a photo, upload it, submit the Check-in, then go back to the Plant page. */
export function CheckInForm({ plantId, photoPrefix }: { plantId: string; photoPrefix: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "pick" });

  async function checkIn(file: File) {
    try {
      const { photo, pathname, variants } = await uploadPhoto(file, photoPrefix, (message) => setState({ kind: "working", message }));
      setState({ kind: "working", message: "Looking over the photo. This can take up to half a minute." });
      const request: CreateCheckInRequest = { photoPathname: pathname, photoVariants: variants };
      const response = await fetch(`/api/plants/${plantId}/check-ins`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
      });
      const body: unknown = await response.json().catch(() => null);
      if (response.status === 422) {
        const rejection = photoRejectionSchema.safeParse(body);
        if (rejection.success) {
          setState({ kind: "retake", rejection: rejection.data, previewUrl: URL.createObjectURL(photo) });
          return;
        }
      }
      if (!response.ok) {
        throw new Error(
          response.status === 502
            ? "Couldn't check the Plant's health just now. Try again in a moment."
            : "Couldn't save the Check-in. Try again.",
        );
      }
      createCheckInResponseSchema.parse(body);
      // Replace, so Back from the Plant page doesn't return to this form.
      router.replace(`/plants/${plantId}`);
    } catch (e) {
      setState({ kind: "pick", error: (e as Error).message });
    }
  }

  switch (state.kind) {
    case "working":
      return (
        <p aria-live="polite" className="text-muted">
          {state.message}
        </p>
      );
    case "retake":
      return <RetakePrompt rejection={state.rejection} previewUrl={state.previewUrl} onRetake={() => setState({ kind: "pick" })} />;
    case "pick":
      return (
        <div className="flex flex-col gap-6">
          {state.error && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200">
              {state.error}
            </p>
          )}
          <PhotoPicker onPhoto={checkIn} />
        </div>
      );
  }
}
