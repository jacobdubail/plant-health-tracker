import Link from "next/link";
import type { ReactNode } from "react";
import { Photo } from "@/components/photo";
import type { PhotoLinks } from "@/contracts/photos";
import { OrientationFrame } from "./orientation-frame";

/** Phones: the column width. Desktop: as tall as the viewport, so a square photo is about 100vh wide. */
const PLATE_SIZES = "(min-width: 1024px) 100vh, (min-width: 640px) 576px, 100vw";

/**
 * The latest Check-in photo, fading into the page. Phones: edge to edge at 4:5 under the
 * back link and `corner` (Edit), with the title set over the fade below it. Desktop: the
 * left column at full viewport height, sticky, cropped around the focal point. A landscape
 * photo gets a shorter panel instead of an extreme crop.
 */
export function PhotoPlate({ photo, caption, corner }: { photo: PhotoLinks | null; caption?: ReactNode; corner?: ReactNode }) {
  return (
    <OrientationFrame className="group relative lg:sticky lg:top-0 lg:h-dvh lg:overflow-hidden lg:data-landscape:h-auto">
      <Photo
        photo={photo}
        size="responsive"
        sizes={PLATE_SIZES}
        priority
        className="aspect-[4/5] w-full group-data-landscape:aspect-[4/3] lg:aspect-auto lg:h-full lg:group-data-landscape:aspect-auto lg:group-data-landscape:h-auto dark:brightness-[.85] dark:saturate-[.9]"
      />
      {/* Phones: shade the top so the links read on a bright photo, and fade the bottom into the title. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/35 via-transparent via-20% to-background lg:hidden"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden bg-linear-to-r from-transparent from-60% to-background lg:block" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden bg-linear-to-b from-transparent from-70% to-background lg:group-data-landscape:block"
      />
      <Link href="/" className="absolute top-4 left-5 py-1 text-sm text-white/90 drop-shadow sm:left-8 lg:top-7">
        ← Plants
      </Link>
      {corner && <div className="absolute top-4 right-5 text-sm text-white/90 drop-shadow sm:right-8 lg:hidden">{corner}</div>}
      {caption && (
        <p className="absolute top-12 left-5 font-serif text-xs text-white/75 italic drop-shadow sm:left-8 lg:top-auto lg:bottom-6 lg:left-8 lg:text-[13px]">
          {caption}
        </p>
      )}
    </OrientationFrame>
  );
}
