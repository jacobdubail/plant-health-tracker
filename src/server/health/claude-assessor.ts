import { generateText, Output, type LanguageModel, type ModelMessage, type UserModelMessage } from "ai";
import { z } from "zod";
import { HEALTH_STATUSES } from "@/contracts/health";
import { toFocalPoint } from "@/lib/focal-point";
import {
  HealthAssessorError,
  type AssessmentInput,
  type HealthAssessment,
  type HealthAssessor,
} from "./health-assessor";

const MAX_INTERVAL_DAYS = 60;
const MAX_TOLERANCE_DAYS = 14;

/**
 * What the model returns. Kept flat (no unions, no numeric bounds) so it maps cleanly
 * onto provider structured-output modes; `toHealthAssessment` enforces the rest.
 */
export const assessorOutputSchema = z.object({
  photoQuality: z.object({
    verdict: z
      .enum(["ok", "unusable", "wrong_plant"])
      .describe("unusable: too blurry, dark, cropped or obstructed to judge. wrong_plant: not the confirmed Species."),
    reason: z.string().nullable().describe("Required unless verdict is ok. One sentence the owner reads before retaking."),
  }),
  status: z.enum(HEALTH_STATUSES).nullable().describe("Null unless verdict is ok."),
  focus: z
    .object({
      x: z.number().describe("Fraction of the photo's width from the left edge, 0 to 1."),
      y: z.number().describe("Fraction of the photo's height from the top edge, 0 to 1."),
    })
    .nullable()
    .describe("Required when verdict is ok, otherwise null. The center of the Plant's foliage, used to crop the photo around it."),
  summary: z.string().describe("Two or three plain sentences on how the Plant looks overall."),
  issues: z.array(z.object({ title: z.string(), detail: z.string() })).describe("Problems visible in the photo."),
  comparison: z
    .string()
    .nullable()
    .describe("How the Plant changed since the previous Check-in, naming its date. Null when there is none."),
  carePlan: z
    .object({
      intervalDays: z.number().describe("Ideal whole days between Waterings."),
      toleranceDays: z.number().describe("Whole days the Watering may move earlier or later without harm."),
      rationale: z.string().describe("One sentence the owner sees, e.g. 'winter, slower growth'."),
    })
    .nullable()
    .describe("Required when there is no current Care Plan. Otherwise only when it should change."),
  newRecommendations: z
    .array(z.object({ title: z.string(), detail: z.string() }))
    .describe("New improvement actions. Never repeat an open Recommendation."),
  recommendationNotes: z
    .array(z.object({ recommendationId: z.string(), note: z.string() }))
    .describe("Notes on existing open Recommendations, e.g. 'still root-bound, more urgent'."),
  looksResolvedIds: z.array(z.string()).describe("Open Recommendation ids the photo suggests are resolved."),
});
export type AssessorOutput = z.infer<typeof assessorOutputSchema>;

const SYSTEM = `You assess the health of one indoor houseplant from a photo for its owner.

The owner has confirmed the plant's Species; treat it as correct unless the photo plainly shows a different plant, in which case the verdict is wrong_plant.
If the photo is too blurry, dark, cropped or obstructed to judge the plant's health, the verdict is unusable. Do not guess from a bad photo.

When the verdict is ok:
- Give an overall status: thriving, ok, struggling or critical.
- Give the focus: the center of the plant's foliage in the new photo, as x and y fractions from the top-left, so the app can crop the photo around the plant.
- List only issues you can see. An empty list is fine.
- The Care Plan is how often to water this plant indoors: intervalDays between waterings and a toleranceDays window. Base it on the Species, the season, the growing conditions if given, and what the photo shows (for example, wilting or crisp edges suggest underwatering, yellowing with soggy soil suggests overwatering).
- Recommendations are specific improvement actions such as repot, fertilize or move away from a vent. Not watering reminders. Do not repeat an open Recommendation; add a note to it instead.

Write for a non-expert in plain, short sentences.`;

export interface ClaudeAssessorOptions {
  /** A Gateway model id such as "anthropic/claude-sonnet-5.5", or a model instance in tests. */
  model: LanguageModel;
}

export function createClaudeHealthAssessor({ model }: ClaudeAssessorOptions): HealthAssessor {
  return {
    async assess(input) {
      let output: AssessorOutput;
      try {
        const result = await generateText({
          model,
          ...(await assessorPrompt(input)),
          output: Output.object({ schema: assessorOutputSchema }),
          maxRetries: 1,
        });
        output = result.output;
      } catch (error) {
        throw new HealthAssessorError("Health Assessment failed", { cause: error });
      }
      return toHealthAssessment(output, input);
    },
  };
}

/** The system prompt and messages for one assessment; exported for the fixture recorder. */
export async function assessorPrompt(input: AssessmentInput): Promise<{ system: string; messages: ModelMessage[] }> {
  return { system: SYSTEM, messages: await buildMessages(input) };
}

async function buildMessages(input: AssessmentInput): Promise<ModelMessage[]> {
  const facts = [
    `Today: ${input.today} (${input.season}).`,
    `Species: ${input.species.scientificName}${input.species.commonNames.length ? ` (${input.species.commonNames.slice(0, 3).join(", ")})` : ""}.`,
    input.growingConditions
      ? `Growing conditions: ${Object.entries(input.growingConditions)
          .map(([k, v]) => `${k}: ${v}`)
          .join("; ")}.`
      : "Growing conditions: not recorded.",
    input.currentCarePlan
      ? `Current Care Plan: water every ${input.currentCarePlan.intervalDays} days ± ${input.currentCarePlan.toleranceDays}.`
      : "Current Care Plan: none yet. You must provide one.",
    input.openRecommendations.length
      ? `Open Recommendations:\n${input.openRecommendations.map((r) => `- [${r.id}] ${r.title}: ${r.detail}`).join("\n")}`
      : "Open Recommendations: none.",
  ];

  const content: Exclude<UserModelMessage["content"], string> = [];
  if (input.previous) {
    const p = input.previous;
    content.push(
      {
        type: "text",
        text: `Previous Check-in on ${p.takenOn}: status ${p.status}. ${p.summary}${p.issues.length ? ` Issues: ${p.issues.map((i) => i.title).join("; ")}.` : ""} Its photo:`,
      },
      { type: "file", mediaType: "image", data: new Uint8Array(await p.photo.arrayBuffer()) },
    );
  }
  content.push(
    { type: "text", text: `${facts.join("\n")}\n\nThe new Check-in photo:` },
    { type: "file", mediaType: "image", data: new Uint8Array(await input.photo.arrayBuffer()) },
  );
  return [{ role: "user", content }];
}

/** Validates the model's answer against what the domain needs and maps it into domain types. */
export function toHealthAssessment(output: AssessorOutput, input: Pick<AssessmentInput, "currentCarePlan" | "openRecommendations" | "previous">): HealthAssessment {
  const { verdict, reason } = output.photoQuality;
  if (verdict !== "ok") {
    const fallback = verdict === "unusable" ? "The photo is too unclear to judge." : "This looks like a different plant.";
    return { verdict, reason: reason?.trim() || fallback };
  }

  if (!output.status) throw new HealthAssessorError("Assessment has no status");
  const carePlanRevision = output.carePlan ? normalizeCarePlan(output.carePlan) : null;
  if (!carePlanRevision && !input.currentCarePlan) throw new HealthAssessorError("Assessment has no Care Plan");

  const openIds = new Set(input.openRecommendations.map((r) => r.id));
  return {
    verdict: "ok",
    status: output.status,
    // A missing or malformed point only costs a centered crop, so it never fails the Check-in.
    focus: toFocalPoint(output.focus),
    summary: output.summary.trim(),
    issues: output.issues,
    comparison: input.previous ? (output.comparison?.trim() || null) : null,
    carePlanRevision,
    newRecommendations: output.newRecommendations.filter((r) => r.title.trim()),
    recommendationNotes: output.recommendationNotes.filter((n) => openIds.has(n.recommendationId)),
    looksResolved: [...new Set(output.looksResolvedIds.filter((id) => openIds.has(id)))],
  };
}

function normalizeCarePlan(plan: NonNullable<AssessorOutput["carePlan"]>) {
  if (!Number.isFinite(plan.intervalDays) || !Number.isFinite(plan.toleranceDays)) {
    throw new HealthAssessorError("Care Plan has non-numeric days");
  }
  const intervalDays = clamp(Math.round(plan.intervalDays), 1, MAX_INTERVAL_DAYS);
  // A window wider than half the interval would let a Watering land right after the last one.
  const toleranceDays = clamp(Math.round(plan.toleranceDays), 0, Math.min(MAX_TOLERANCE_DAYS, Math.floor(intervalDays / 2)));
  return { intervalDays, toleranceDays, rationale: plan.rationale.trim() };
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
