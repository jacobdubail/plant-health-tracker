/**
 * Records one live Health Assessment as a test fixture. Costs one AI Gateway call.
 *   pnpm dlx tsx scripts/record-assessor-fixture.mts <photo.jpg> <fixture-name> [scientific name]
 * Needs AI_GATEWAY_MODEL and VERCEL_OIDC_TOKEN in .env.local (`vercel env pull`).
 */
import { readFile, writeFile } from "node:fs/promises";
import { config } from "dotenv";
import { generateText, Output } from "ai";
import { assessorOutputSchema, assessorPrompt } from "../src/server/health/claude-assessor";

config({ path: ".env.local" });

const [photoPath, name, scientificName = "Epipremnum aureum"] = process.argv.slice(2);
if (!photoPath || !name) throw new Error("usage: record-assessor-fixture <photo> <name> [scientific name]");
const model = process.env.AI_GATEWAY_MODEL;
if (!model) throw new Error("AI_GATEWAY_MODEL is not set");

const photo = new Blob([await readFile(photoPath)], { type: "image/jpeg" });
const result = await generateText({
  model,
  ...(await assessorPrompt({
    photo,
    species: { scientificName, commonNames: [] },
    growingConditions: null,
    currentCarePlan: null,
    previous: null,
    openRecommendations: [],
    today: "2026-12-19",
    season: "winter",
  })),
  output: Output.object({ schema: assessorOutputSchema }),
});

const fixture = { model, recordedOn: new Date().toISOString().slice(0, 10), photo: photoPath.split("/").pop(), text: result.text };
await writeFile(`src/server/health/__fixtures__/${name}.json`, `${JSON.stringify(fixture, null, 2)}\n`);
console.log(JSON.stringify(result.output, null, 2));
