import "server-only";
import { createPlantNetIdentifier } from "./plantnet";
import type { SpeciesIdentifier } from "./species-identifier";

let identifier: SpeciesIdentifier | undefined;

export function speciesIdentifier(): SpeciesIdentifier {
  const apiKey = process.env.PLANTNET_API_KEY;
  if (!apiKey) throw new Error("PLANTNET_API_KEY is not set");
  identifier ??= createPlantNetIdentifier({ apiKey });
  return identifier;
}
