"use client";

import { useState, type PointerEvent } from "react";
import { objectPosition, type FocalPoint } from "@/lib/focal-point";

interface SliderPhoto {
  /** The 2048px original: the slot can be wide and the two photos are compared closely. */
  url: string;
  label: string;
  /** Where the Plant sits in the photo; null means centered. */
  focus: FocalPoint | null;
}

/**
 * Two photos stacked, "before" revealed from the left up to the divider. A native range
 * input (visually hidden, still focusable) carries keyboard and assistive-tech control;
 * pointer events on the frame let a finger or mouse drag anywhere, while `touch-pan-y`
 * keeps vertical page scrolling.
 */
export function BeforeAfterSlider({ before, after }: { before: SliderPhoto; after: SliderPhoto }) {
  const [position, setPosition] = useState(50);

  function moveTo(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const percent = ((event.clientX - rect.left) / rect.width) * 100;
    setPosition(Math.round(Math.min(100, Math.max(0, percent))));
  }

  return (
    <div
      className="relative aspect-square w-full touch-pan-y select-none overflow-hidden rounded-2xl bg-surface-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-green-700 has-[:focus-visible]:ring-offset-2"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        moveTo(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) moveTo(event);
      }}
    >
      <Photo photo={after} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
        <Photo photo={before} />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white/90 shadow" style={{ left: `${position}%` }}>
        <div className="absolute top-1/2 left-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-zinc-800 shadow">
          ⇔
        </div>
      </div>
      <span aria-hidden className="pointer-events-none absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">
        {before.label}
      </span>
      <span aria-hidden className="pointer-events-none absolute top-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">
        {after.label}
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        aria-label={`Before and after: ${before.label} and ${after.label}`}
        aria-valuetext={`${position}% ${before.label}`}
        className="sr-only"
      />
    </div>
  );
}

function Photo({ photo }: { photo: SliderPhoto }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- signed link to a private photo
    <img
      src={photo.url}
      alt={photo.label}
      width={2048}
      height={2048}
      decoding="async"
      draggable={false}
      className="absolute inset-0 size-full object-cover"
      style={{ objectPosition: objectPosition(photo.focus) }}
    />
  );
}
