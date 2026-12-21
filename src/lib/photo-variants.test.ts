import { describe, expect, it } from "vitest";
import { allPhotoPathnames, isVariantPathname, photoPathnames, variantPathname } from "./photo-variants";

const original = "photos/owner_1/3f2a-AbC123.jpg";

describe("variantPathname", () => {
  it("names a copy from the original's stem, width and format", () => {
    expect(variantPathname(original, 1200, "webp")).toBe("photos/owner_1/3f2a-AbC123-w1200.webp");
    expect(variantPathname(original, 400, "jpg")).toBe("photos/owner_1/3f2a-AbC123-w400.jpg");
  });

  it("only strips an extension from the last segment", () => {
    expect(variantPathname("photos/o.x/abc", 400, "webp")).toBe("photos/o.x/abc-w400.webp");
  });
});

describe("isVariantPathname", () => {
  it("recognises copies and nothing else", () => {
    expect(isVariantPathname(variantPathname(original, 400, "webp"))).toBe(true);
    expect(isVariantPathname(variantPathname(original, 1200, "jpg"))).toBe(true);
    expect(isVariantPathname(original)).toBe(false);
    expect(isVariantPathname("photos/o/abc-w999.webp")).toBe(false);
  });
});

describe("photoPathnames", () => {
  it("points each size at its copy", () => {
    expect(photoPathnames(original, "webp")).toEqual({
      full: original,
      large: "photos/owner_1/3f2a-AbC123-w1200.webp",
      thumb: "photos/owner_1/3f2a-AbC123-w400.webp",
    });
  });

  it("falls back to the original for every size when the photo has no copies", () => {
    expect(photoPathnames(original, null)).toEqual({ full: original, large: original, thumb: original });
  });
});

describe("allPhotoPathnames", () => {
  it("covers the original and every copy in every format", () => {
    expect(allPhotoPathnames(original)).toEqual([
      original,
      "photos/owner_1/3f2a-AbC123-w1200.webp",
      "photos/owner_1/3f2a-AbC123-w400.webp",
      "photos/owner_1/3f2a-AbC123-w1200.jpg",
      "photos/owner_1/3f2a-AbC123-w400.jpg",
    ]);
  });
});
