import type { PhotoLinks } from "@/contracts/photos";
import { objectPosition } from "@/lib/focal-point";
import { PHOTO_VARIANT_WIDTHS } from "@/lib/photo-variants";

const FULL_WIDTH = 2048;

type Size =
  /** A small tile: the 400px copy. */
  | { size: "thumb" }
  /** One slot that spans phone to desktop widths: the browser picks 1200px or 2048px from `sizes`. */
  | { size: "responsive"; sizes: string };

/**
 * A Check-in photo, or a blank tile. Shape and size come from `className`; `width` and
 * `height` only give the browser a square aspect ratio so nothing shifts while it loads.
 * Pass `priority` for photos above the fold; the rest load lazily. The crop centers on
 * the photo's focal point when it has one.
 */
export function Photo({
  photo,
  className,
  alt = "",
  priority = false,
  ...size
}: { photo: PhotoLinks | null; className: string; alt?: string; priority?: boolean } & Size) {
  if (!photo) return <div className={`bg-surface-muted ${className}`} />;
  const common = {
    className: `object-cover ${className}`,
    loading: priority ? "eager" : "lazy",
    fetchPriority: priority ? "high" : "auto",
    decoding: "async",
    style: { objectPosition: objectPosition(photo.focus) },
  } as const;
  if (size.size === "thumb") {
    const width = PHOTO_VARIANT_WIDTHS.thumb;
    // eslint-disable-next-line @next/next/no-img-element -- signed link to a private photo; sizes are pre-rendered
    return <img src={photo.thumb} alt={alt} width={width} height={width} {...common} />;
  }
  const large = PHOTO_VARIANT_WIDTHS.large;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- signed link to a private photo; sizes are pre-rendered
    <img
      src={photo.large}
      alt={alt}
      srcSet={`${photo.large} ${large}w, ${photo.full} ${FULL_WIDTH}w`}
      sizes={size.sizes}
      width={large}
      height={large}
      {...common}
    />
  );
}

/** For a photo in the Plant page's column: full width on phones, half of the 6xl layout on desktop. */
export const PLANT_COLUMN_SIZES = "(min-width: 1024px) 544px, (min-width: 640px) 512px, calc(100vw - 2rem)";
