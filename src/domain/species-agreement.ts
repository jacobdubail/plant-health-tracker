/**
 * ADR 0002: the owner's confirmed Species is authoritative, and a later Check-in whose
 * identification disagrees with it is a possible wrong-plant photo. Pl@ntNet often
 * names a sibling species (a pothos comes back as Epipremnum pinnatum), so agreement is
 * judged by genus, and only a confident identification can disagree.
 */
import { defaultCommonName, type SpeciesCandidate } from "@/contracts/species";

/** Below this the top match is too unsure to overrule the owner. */
export const DISAGREEMENT_MIN_CONFIDENCE = 0.5;
/** A same-genus candidate at or above this counts as agreement. */
export const AGREEMENT_MIN_CONFIDENCE = 0.1;

export interface ConfirmedSpecies {
  scientificName: string;
  commonNames: string[];
}

function genusOf(scientificName: string): string {
  return scientificName.trim().split(/\s+/)[0].toLowerCase();
}

/**
 * The confident identification that contradicts the confirmed Species, or null when the
 * candidates agree or are too unsure to tell.
 */
export function speciesDisagreement(candidates: readonly SpeciesCandidate[], confirmed: ConfirmedSpecies): SpeciesCandidate | null {
  const [top] = candidates;
  if (!top || (top.confidence ?? 0) < DISAGREEMENT_MIN_CONFIDENCE) return null;
  const genus = genusOf(confirmed.scientificName);
  const agrees = candidates.some(
    (c) => genusOf(c.scientificName) === genus && (c === top || (c.confidence ?? 0) >= AGREEMENT_MIN_CONFIDENCE),
  );
  return agrees ? null : top;
}

/** What the owner reads before retaking the photo. */
export function disagreementReason(identified: SpeciesCandidate, confirmed: ConfirmedSpecies): string {
  return `This looks like ${defaultCommonName(identified)} (${identified.scientificName}), not ${defaultCommonName(confirmed)}. Retake the photo of this Plant.`;
}
