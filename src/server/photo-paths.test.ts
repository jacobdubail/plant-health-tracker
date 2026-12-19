import { describe, expect, it } from "vitest";
import { isOwnedPhoto, ownerPhotoPrefix } from "./photo-paths";

describe("isOwnedPhoto", () => {
  it("accepts a photo inside the owner's folder", () => {
    expect(isOwnedPhoto("user_a", `${ownerPhotoPrefix("user_a")}plant-123.jpg`)).toBe(true);
  });

  it("rejects another owner's photo", () => {
    expect(isOwnedPhoto("user_a", "photos/user_b/plant.jpg")).toBe(false);
  });

  it("rejects an owner id that is only a prefix of another", () => {
    expect(isOwnedPhoto("user_a", "photos/user_ab/plant.jpg")).toBe(false);
  });

  it("rejects path traversal and empty segments", () => {
    expect(isOwnedPhoto("user_a", "photos/user_a/../user_b/plant.jpg")).toBe(false);
    expect(isOwnedPhoto("user_a", "photos/user_a//plant.jpg")).toBe(false);
  });
});
