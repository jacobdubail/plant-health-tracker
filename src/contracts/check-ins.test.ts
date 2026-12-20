import { describe, expect, it } from "vitest";
import { createCheckInRequestSchema, createCheckInResponseSchema, type CreateCheckInResponse } from "./check-ins";
import { photoRejectionSchema } from "./health";

const response: CreateCheckInResponse = {
  checkIn: { id: crypto.randomUUID(), takenAt: "2026-12-19T18:00:00.000Z" },
  assessment: { status: "ok", summary: "Fine.", issues: [], comparison: "Two new leaves since Dec 3." },
  carePlanRevision: { intervalDays: 10, toleranceDays: 3, rationale: "Winter, slower growth." },
  recommendations: [{ id: crypto.randomUUID(), title: "Repot", detail: "Roots are circling.", status: "open", looksResolved: false, notes: [] }],
  plant: {
    id: crypto.randomUUID(),
    nickname: "Kitchen Pothos",
    archived: false,
    createdAt: "2026-12-01T18:00:00.000Z",
    species: { scientificName: "Epipremnum aureum", commonName: "Golden pothos" },
    photoUrl: null,
    watering: null,
  },
};

describe("createCheckInRequestSchema", () => {
  it("requires a photo pathname", () => {
    expect(createCheckInRequestSchema.safeParse({}).success).toBe(false);
    expect(createCheckInRequestSchema.safeParse({ photoPathname: "" }).success).toBe(false);
    expect(createCheckInRequestSchema.parse({ photoPathname: "photos/o/a.jpg" })).toEqual({ photoPathname: "photos/o/a.jpg" });
  });
});

describe("createCheckInResponseSchema", () => {
  it("accepts an Assessment with a Care Plan revision", () => {
    expect(createCheckInResponseSchema.parse(response)).toEqual(response);
  });

  it("accepts an unchanged Care Plan as null", () => {
    expect(createCheckInResponseSchema.safeParse({ ...response, carePlanRevision: null }).success).toBe(true);
  });

  it("requires takenAt as an ISO timestamp", () => {
    expect(createCheckInResponseSchema.safeParse({ ...response, checkIn: { ...response.checkIn, takenAt: "today" } }).success).toBe(false);
  });

  it("is not a photo rejection, so clients can tell the two apart", () => {
    expect(photoRejectionSchema.safeParse(response).success).toBe(false);
    expect(
      createCheckInResponseSchema.safeParse({ error: "photo-rejected", verdict: "wrong_plant", reason: "A fern." }).success,
    ).toBe(false);
  });
});
