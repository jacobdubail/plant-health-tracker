import { useId, type ChangeEvent } from "react";

/** Camera and gallery inputs for a Check-in photo. Used inside client components. */
export function PhotoPicker({ onPhoto }: { onPhoto: (file: File) => void }) {
  const cameraId = useId();
  const galleryId = useId();
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onPhoto(file);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted">Take a photo of the whole Plant, or choose one you already have.</p>
      {/*
        Android 14+ Chrome routes a plain image input to the system photo picker, which has
        no camera option. `capture` opens the camera directly, so the camera gets its own
        input. Hidden on mouse-driven devices, where `capture` is ignored.
      */}
      <label
        htmlFor={cameraId}
        className="flex h-40 cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-border-strong bg-surface text-lg font-medium focus-within:ring-2 focus-within:ring-green-600 pointer-fine:hidden"
      >
        Take a photo
        <input id={cameraId} type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} />
      </label>
      <label
        htmlFor={galleryId}
        className="flex cursor-pointer items-center justify-center rounded-2xl border border-border-strong bg-surface py-3 font-medium focus-within:ring-2 focus-within:ring-green-600 pointer-fine:h-40 pointer-fine:border-2 pointer-fine:border-dashed pointer-fine:text-lg"
      >
        Choose a photo
        <input id={galleryId} type="file" accept="image/*" className="sr-only" onChange={pick} />
      </label>
    </div>
  );
}
