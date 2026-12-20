import { describe, expect, it } from "vitest";
import {
  CARE_NOTE_MAX_LENGTH,
  closeRecommendationResponseSchema,
  completeRecommendationRequestSchema,
  createCareNoteRequestSchema,
  openRecommendationsResponseSchema,
} from "./care";

const id = () => crypto.randomUUID();

describe("completeRecommendationRequestSchema", () => {
  it("accepts an empty body and a trimmed note", () => {
    expect(completeRecommendationRequestSchema.parse({})).toEqual({});
    expect(completeRecommendationRequestSchema.parse({ note: "  Repotted.  " })).toEqual({ note: "Repotted." });
  });

  it("rejects an overlong note", () => {
    expect(completeRecommendationRequestSchema.safeParse({ note: "x".repeat(CARE_NOTE_MAX_LENGTH + 1) }).success).toBe(false);
  });
});

describe("createCareNoteRequestSchema", () => {
  it("rejects a blank note", () => {
    expect(createCareNoteRequestSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(createCareNoteRequestSchema.safeParse({}).success).toBe(false);
  });

  it("trims the note", () => {
    expect(createCareNoteRequestSchema.parse({ body: " Moved to the east window. " })).toEqual({ body: "Moved to the east window." });
  });
});

describe("closeRecommendationResponseSchema", () => {
  const recommendation = { id: id(), title: "Repot", status: "done", closedAt: "2026-12-19T18:00:00.000Z" } as const;

  it("accepts done with a linked Care Note", () => {
    const body = {
      recommendation,
      careNote: { id: id(), body: "Repotted.", createdAt: recommendation.closedAt, recommendation: { id: recommendation.id, title: "Repot" } },
    };
    expect(closeRecommendationResponseSchema.parse(body)).toEqual(body);
  });

  it("does not allow closing back to open", () => {
    expect(closeRecommendationResponseSchema.safeParse({ recommendation: { ...recommendation, status: "open" }, careNote: null }).success).toBe(false);
  });
});

describe("openRecommendationsResponseSchema", () => {
  const rec = { id: id(), title: "Repot", detail: "Roots are circling.", status: "open", looksResolved: true } as const;

  it("carries Assessor notes on each Recommendation", () => {
    const body = { recommendations: [{ ...rec, notes: [{ checkInId: id(), note: "More urgent.", at: "2026-12-19T18:00:00.000Z" }] }] };
    expect(openRecommendationsResponseSchema.parse(body)).toEqual(body);
  });

  it("requires notes, even when empty", () => {
    expect(openRecommendationsResponseSchema.safeParse({ recommendations: [rec] }).success).toBe(false);
  });
});
