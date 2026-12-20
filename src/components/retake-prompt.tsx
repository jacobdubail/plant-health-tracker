import type { PhotoRejection } from "@/contracts/health";

/** Shown when a Check-in photo is rejected; nothing was saved. */
export function RetakePrompt({
  rejection,
  previewUrl,
  onRetake,
}: {
  rejection: PhotoRejection;
  previewUrl: string;
  onRetake: () => void;
}) {
  return (
    <section role="alert" className="flex flex-col gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
      <img src={previewUrl} alt="The rejected photo" className="max-h-56 w-full rounded-2xl object-cover opacity-60" />
      <div className="rounded-xl bg-amber-50 p-4 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
        <p className="font-medium">
          {rejection.verdict === "wrong_plant" ? "This looks like a different plant" : "This photo can't be used"}
        </p>
        <p className="mt-1 text-sm">{rejection.reason}</p>
        <p className="mt-2 text-sm">Nothing was saved.</p>
      </div>
      <button type="button" onClick={onRetake} className="rounded-full bg-green-700 px-5 py-3 font-medium text-white">
        Retake photo
      </button>
    </section>
  );
}
