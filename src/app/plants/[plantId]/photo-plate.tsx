import Link from "next/link";
import type { ReactNode } from "react";
import { Photo } from "@/components/photo";
import type { PhotoLinks } from "@/contracts/photos";
import { OrientationFrame } from "./orientation-frame";

/** Phones: the column width. Desktop: as tall as the viewport, so a square photo is about 100vh wide. */
const PLATE_SIZES = "(min-width: 1024px) 100vh, (min-width: 640px) 512px, calc(100vw - 2rem)";

/**
 * The latest Check-in photo. Phones: a rounded square at the top of the page. Desktop: the
 * left column at full viewport height, sticky, cropped around the focal point and fading
 * into the page. A landscape photo gets a shorter panel instead of an extreme crop.
 */
export function PhotoPlate({ photo, caption }: { photo: PhotoLinks | null; caption?: ReactNode }) {
  return (
    <OrientationFrame className="group relative lg:sticky lg:top-0 lg:h-dvh lg:overflow-hidden lg:data-landscape:h-auto">
      <Photo
        photo={photo}
        size="responsive"
        sizes={PLATE_SIZES}
        priority
        className="aspect-square w-full rounded-2xl lg:aspect-auto lg:h-full lg:rounded-none lg:group-data-landscape:h-auto lg:dark:brightness-[.85] lg:dark:saturate-[.9]"
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden bg-linear-to-r from-transparent from-60% to-background lg:block" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 hidden bg-linear-to-b from-transparent from-70% to-background lg:group-data-landscape:block"
      />
      <Link href="/" className="absolute top-7 left-8 hidden text-sm text-white/90 drop-shadow lg:block">
        ← Plants
      </Link>
      {caption && <p className="absolute bottom-6 left-8 hidden font-serif text-[13px] text-white/75 italic drop-shadow lg:block">{caption}</p>}
    </OrientationFrame>
  );
}
