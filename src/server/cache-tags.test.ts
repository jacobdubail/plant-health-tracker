import { describe, expect, it } from "vitest";
import { ownerTag, plantTag, tagsForWrite } from "./cache-tags";

const ownerId = "owner_1";
const plantId = "6F1C2D3E-0000-4000-8000-000000000001";
const other = "6f1c2d3e-0000-4000-8000-000000000002";

describe("tags", () => {
  it("key owner data by owner and Plant data by a lower-cased Plant id", () => {
    expect(ownerTag(ownerId)).toBe("owner:owner_1");
    expect(plantTag(plantId)).toBe("plant:6f1c2d3e-0000-4000-8000-000000000001");
  });
});

describe("tagsForWrite", () => {
  it.each([
    ["plant-added", { kind: "plant-added", ownerId, plantId }],
    ["plant-changed", { kind: "plant-changed", ownerId, plantId }],
    ["check-in", { kind: "check-in", ownerId, plantId }],
    ["recommendation", { kind: "recommendation", ownerId, plantId }],
  ] as const)("%s invalidates the owner's summaries and that Plant's sections", (_, write) => {
    expect(tagsForWrite(write)).toEqual([ownerTag(ownerId), plantTag(plantId)]);
  });

  it("waterings invalidate the owner's summaries and each Plant watered, once", () => {
    expect(tagsForWrite({ kind: "waterings", ownerId, plantIds: [plantId, other, plantId.toLowerCase()] })).toEqual([
      ownerTag(ownerId),
      plantTag(plantId),
      plantTag(other),
    ]);
  });

  it("a Care Note invalidates only its Plant: nothing owner-wide shows Care Notes", () => {
    expect(tagsForWrite({ kind: "care-note", ownerId, plantId })).toEqual([plantTag(plantId)]);
  });

  it("settings invalidate the owner's data: due dates re-snap to the new Watering Days", () => {
    expect(tagsForWrite({ kind: "settings", ownerId })).toEqual([ownerTag(ownerId)]);
  });
});
