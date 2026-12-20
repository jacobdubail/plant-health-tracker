import { describe, expect, it } from "vitest";
import type { SpeciesCandidate } from "@/contracts/species";
import { disagreementReason, speciesDisagreement } from "./species-agreement";

const candidate = (scientificName: string, confidence: number | null, commonNames: string[] = []): SpeciesCandidate => ({
  scientificName,
  authorship: "",
  commonNames,
  confidence,
  gbifId: null,
  powoId: null,
});

const pothos = { scientificName: "Epipremnum aureum", commonNames: ["Golden pothos"] };

describe("speciesDisagreement", () => {
  it("agrees when Pl@ntNet names a sibling species in the same genus", () => {
    expect(speciesDisagreement([candidate("Epipremnum pinnatum", 0.83)], pothos)).toBeNull();
  });

  it("disagrees when a confident match is another genus", () => {
    const fern = candidate("Nephrolepis exaltata", 0.9, ["Boston fern"]);
    expect(speciesDisagreement([fern, candidate("Nephrolepis cordifolia", 0.05)], pothos)).toBe(fern);
  });

  it("agrees when a same-genus runner-up is plausible", () => {
    expect(speciesDisagreement([candidate("Philodendron hederaceum", 0.6), candidate("Epipremnum aureum", 0.2)], pothos)).toBeNull();
  });

  it("ignores a same-genus runner-up that is only noise", () => {
    expect(speciesDisagreement([candidate("Philodendron hederaceum", 0.9), candidate("Epipremnum aureum", 0.01)], pothos)).not.toBeNull();
  });

  it("does not disagree when the top match is unsure", () => {
    expect(speciesDisagreement([candidate("Philodendron hederaceum", 0.3)], pothos)).toBeNull();
  });

  it("does not disagree when nothing was recognized", () => {
    expect(speciesDisagreement([], pothos)).toBeNull();
  });

  it("compares genus case-insensitively", () => {
    expect(speciesDisagreement([candidate("epipremnum Aureum", 0.9)], pothos)).toBeNull();
  });
});

describe("disagreementReason", () => {
  it("names both Species by common name", () => {
    expect(disagreementReason(candidate("Nephrolepis exaltata", 0.9, ["Boston fern"]), pothos)).toBe(
      "This looks like Boston fern (Nephrolepis exaltata), not Golden pothos. Retake the photo of this Plant.",
    );
  });
});
