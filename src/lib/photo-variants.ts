/**
 * Resized copies of a Check-in photo, stored next to the original and named from its
 * pathname, so no column holds their names. The original (a 2048px JPEG) is `full`.
 */
export const PHOTO_VARIANT_WIDTHS = { large: 1200, thumb: 400 } as const;

export type PhotoVariant = "full" | keyof typeof PHOTO_VARIANT_WIDTHS;

/** Encoding of a photo's `large` and `thumb` copies; null when it has none (yet). */
export const PHOTO_VARIANT_FORMATS = ["webp", "jpg"] as const;
export type PhotoVariantFormat = (typeof PHOTO_VARIANT_FORMATS)[number];

export const PHOTO_VARIANT_CONTENT_TYPES: Record<PhotoVariantFormat, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
};

/** `photos/o/abc.jpg` → `photos/o/abc-w400.webp`. */
export function variantPathname(original: string, width: number, format: PhotoVariantFormat): string {
  const slash = original.lastIndexOf("/");
  const dot = original.lastIndexOf(".");
  const stem = dot > slash ? original.slice(0, dot) : original;
  return `${stem}-w${width}.${format}`;
}

const VARIANT_SUFFIX = new RegExp(`-w(${Object.values(PHOTO_VARIANT_WIDTHS).join("|")})\\.(${PHOTO_VARIANT_FORMATS.join("|")})$`);

export function isVariantPathname(pathname: string): boolean {
  return VARIANT_SUFFIX.test(pathname);
}

export type PhotoPathnames = Record<PhotoVariant, string>;

/** Where each size of a photo lives; every size falls back to the original when it has no copies. */
export function photoPathnames(original: string, format: PhotoVariantFormat | null): PhotoPathnames {
  if (!format) return { full: original, large: original, thumb: original };
  return {
    full: original,
    large: variantPathname(original, PHOTO_VARIANT_WIDTHS.large, format),
    thumb: variantPathname(original, PHOTO_VARIANT_WIDTHS.thumb, format),
  };
}

/** The original and every copy it could have, in any format: what deleting a photo removes. */
export function allPhotoPathnames(original: string): string[] {
  return [
    original,
    ...PHOTO_VARIANT_FORMATS.flatMap((format) =>
      Object.values(PHOTO_VARIANT_WIDTHS).map((width) => variantPathname(original, width, format)),
    ),
  ];
}
