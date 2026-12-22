import { describe, expect, it } from "vitest";
import {
  checkInTimelineResponseSchema,
  createCheckInRequestSchema,
  createCheckInResponseSchema,
  type CreateCheckInResponse,
  pastCheckInResponseSchema,
} from "./check-ins";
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
    growingConditions: null,
    createdAt: "2026-12-01T18:00:00.000Z",
    species: { scientificName: "Epipremnum aureum", commonName: "Golden pothos" },
    photo: null,
    health: null,
    watering: null,
  },
};

describe("createCheckInRequestSchema", () => {
  it("requires a photo pathname", () => {
    expect(createCheckInRequestSchema.safeParse({}).success).toBe(false);
    expect(createCheckInRequestSchema.safeParse({ photoPathname: "" }).success).toBe(false);
    expect(createCheckInRequestSchema.parse({ photoPathname: "photos/o/a.jpg" })).toEqual({ photoPathname: "photos/o/a.jpg" });
  });

  it("takes the format of the resized copies, or none", () => {
    const photoPathname = "photos/o/a.jpg";
    expect(createCheckInRequestSchema.parse({ photoPathname, photoVariants: "webp" }).photoVariants).toBe("webp");
    expect(createCheckInRequestSchema.parse({ photoPathname, photoVariants: null }).photoVariants).toBeNull();
    expect(createCheckInRequestSchema.safeParse({ photoPathname, photoVariants: "png" }).success).toBe(false);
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

const PHOTO = { full: "https://blob.example/a.jpg?sig=1", large: "https://blob.example/a-w1200.webp?sig=1", thumb: "https://blob.example/a-w400.webp?sig=1", focus: { x: 0.45, y: 0.6 } };

describe("checkInTimelineResponseSchema", () => {
  it("accepts Check-ins with signed photo links at each size", () => {
    const body = {
      checkIns: [
        { id: crypto.randomUUID(), takenAt: "2026-12-03T18:00:00.000Z", status: "ok", photo: PHOTO },
        { id: crypto.randomUUID(), takenAt: "2026-12-19T18:00:00.000Z", status: "struggling", photo: PHOTO },
      ],
    };
    expect(checkInTimelineResponseSchema.parse(body)).toEqual(body);
  });

  it("rejects a Check-in missing a size", () => {
    const entry = { id: crypto.randomUUID(), takenAt: "2026-12-03T18:00:00.000Z", status: "ok", photo: { full: PHOTO.full } };
    expect(checkInTimelineResponseSchema.safeParse({ checkIns: [entry] }).success).toBe(false);
  });

  it("rejects an unknown status", () => {
    const entry = { id: crypto.randomUUID(), takenAt: "2026-12-03T18:00:00.000Z", status: "dead", photo: PHOTO };
    expect(checkInTimelineResponseSchema.safeParse({ checkIns: [entry] }).success).toBe(false);
  });
});

describe("pastCheckInResponseSchema", () => {
  it("accepts the photo with its Health Assessment", () => {
    const body = {
      checkIn: {
        id: crypto.randomUUID(),
        takenAt: "2026-12-19T18:00:00.000Z",
        photo: PHOTO,
        assessment: { status: "struggling", summary: "More yellow.", issues: [{ title: "Yellowing", detail: "Four leaves." }], comparison: "Spread since Dec 3." },
      },
    };
    expect(pastCheckInResponseSchema.parse(body)).toEqual(body);
  });
});
