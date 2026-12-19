import type { SpeciesCandidate } from "@/contracts/species";

/** Suggests and looks up Species. Provider response shapes stay inside adapters. */
export interface SpeciesIdentifier {
  /** Ranked by confidence, highest first. Empty when no plant is recognized. */
  identify(photo: Blob): Promise<SpeciesCandidate[]>;
  /** Species whose scientific name starts with `query`. */
  search(query: string): Promise<SpeciesCandidate[]>;
}

export class SpeciesIdentifierError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "SpeciesIdentifierError";
  }
}
