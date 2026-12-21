import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
import dark from "./__fixtures__/assess-dark-unusable.json";
import healthy from "./__fixtures__/assess-pothos-healthy.json";
import wrongPlant from "./__fixtures__/assess-wrong-plant.json";
import { createClaudeHealthAssessor, toHealthAssessment, type AssessorOutput } from "./claude-assessor";
import { HealthAssessorError, seasonOf, type AssessmentInput } from "./health-assessor";

/** Replays a recorded model response; no live calls. */
function replay(text: string) {
  return new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: "text", text }],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
        outputTokens: { total: 1, text: 1, reasoning: undefined },
      },
      warnings: [],
    }),
  });
}

const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" });

const firstCheckIn: AssessmentInput = {
  photo,
  species: { scientificName: "Epipremnum aureum", commonNames: ["Golden pothos"] },
  growingConditions: null,
  currentCarePlan: null,
  previous: null,
  openRecommendations: [],
  today: "2026-12-19",
  season: "winter",
};

describe("Claude Health Assessor contract (recorded responses)", () => {
  it("maps a healthy Plant to status, issues, Care Plan and Recommendations", async () => {
    const assessment = await createClaudeHealthAssessor({ model: replay(healthy.text) }).assess(firstCheckIn);

    expect(assessment.verdict).toBe("ok");
    if (assessment.verdict !== "ok") return;
    expect(assessment.status).toBe("ok");
    expect(assessment.summary).not.toBe("");
    expect(assessment.issues.length).toBeGreaterThan(0);
    expect(assessment.carePlanRevision).toEqual({ intervalDays: 10, toleranceDays: 3, rationale: expect.any(String) });
    expect(assessment.newRecommendations.map((r) => r.title)).toContain("Soften the direct sun");
    expect(assessment.comparison).toBeNull();
    expect(assessment.focus).toEqual({ x: 0.5, y: 0.42 });
  });

  it("maps a dark, blurry photo to an unusable verdict with a reason", async () => {
    const assessment = await createClaudeHealthAssessor({ model: replay(dark.text) }).assess(firstCheckIn);
    expect(assessment).toEqual({ verdict: "unusable", reason: expect.stringMatching(/dark|blurry/i) });
  });

  it("maps a photo of a different plant to a wrong_plant verdict with a reason", async () => {
    const assessment = await createClaudeHealthAssessor({ model: replay(wrongPlant.text) }).assess(firstCheckIn);
    expect(assessment).toEqual({ verdict: "wrong_plant", reason: expect.stringMatching(/pothos/i) });
  });

  it("sends the photo to the model", async () => {
    const model = replay(healthy.text);
    await createClaudeHealthAssessor({ model }).assess(firstCheckIn);
    const [message] = model.doGenerateCalls[0].prompt.filter((m) => m.role === "user");
    expect(JSON.stringify(message.content)).toContain('"type":"file"');
  });

  it("raises a typed error when the model output does not match the schema", async () => {
    const assessor = createClaudeHealthAssessor({ model: replay('{"photoQuality":{"verdict":"maybe"}}') });
    await expect(assessor.assess(firstCheckIn)).rejects.toBeInstanceOf(HealthAssessorError);
  });
});

describe("toHealthAssessment", () => {
  const base: AssessorOutput = JSON.parse(healthy.text);

  it("clamps an out-of-range focal point and drops a missing one", () => {
    const clamped = toHealthAssessment({ ...base, focus: { x: 1.3, y: -0.1 } }, firstCheckIn);
    expect(clamped.verdict === "ok" && clamped.focus).toEqual({ x: 1, y: 0 });
    const missing = toHealthAssessment({ ...base, focus: null }, firstCheckIn);
    expect(missing.verdict === "ok" && missing.focus).toBeNull();
  });

  it("rejects an ok verdict with no Care Plan when the Plant has none", () => {
    expect(() => toHealthAssessment({ ...base, carePlan: null }, firstCheckIn)).toThrow(HealthAssessorError);
  });

  it("keeps the current Care Plan when no revision is given", () => {
    const input = { ...firstCheckIn, currentCarePlan: { intervalDays: 7, toleranceDays: 2, rationale: "" } };
    const assessment = toHealthAssessment({ ...base, carePlan: null }, input);
    expect(assessment.verdict === "ok" && assessment.carePlanRevision).toBeNull();
  });

  it("rounds and bounds the Care Plan", () => {
    const assessment = toHealthAssessment(
      { ...base, carePlan: { intervalDays: 4.6, toleranceDays: 9, rationale: " dry air " } },
      firstCheckIn,
    );
    expect(assessment.verdict === "ok" && assessment.carePlanRevision).toEqual({
      intervalDays: 5,
      toleranceDays: 2,
      rationale: "dry air",
    });
  });

  it("drops notes and looks-resolved flags for Recommendations that are not open", () => {
    const input = { ...firstCheckIn, openRecommendations: [{ id: "r1", title: "Repot", detail: "" }] };
    const assessment = toHealthAssessment(
      {
        ...base,
        recommendationNotes: [
          { recommendationId: "r1", note: "more urgent" },
          { recommendationId: "zzz", note: "invented" },
        ],
        looksResolvedIds: ["r1", "r1", "zzz"],
      },
      input,
    );
    expect(assessment.verdict === "ok" && assessment.recommendationNotes).toEqual([
      { recommendationId: "r1", note: "more urgent" },
    ]);
    expect(assessment.verdict === "ok" && assessment.looksResolved).toEqual(["r1"]);
  });

  it("fills in a reason when a rejection comes without one", () => {
    expect(toHealthAssessment({ ...base, photoQuality: { verdict: "unusable", reason: " " } }, firstCheckIn)).toEqual({
      verdict: "unusable",
      reason: expect.any(String),
    });
  });
});

describe("seasonOf", () => {
  it.each([
    ["2026-12-19", "winter"],
    ["2026-02-28", "winter"],
    ["2026-03-01", "spring"],
    ["2026-08-31", "summer"],
    ["2026-11-30", "autumn"],
  ])("%s is %s", (date, season) => {
    expect(seasonOf(date)).toBe(season);
  });
});
