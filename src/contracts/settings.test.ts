import { describe, expect, it } from "vitest";
import { updateWateringSettingsRequestSchema } from "./settings";

const valid = { wateringWeekdays: [3, 0], timezone: "America/Los_Angeles" };
const parse = (input: unknown) => updateWateringSettingsRequestSchema.safeParse(input);

describe("updateWateringSettingsRequestSchema", () => {
  it("accepts weekdays and a timezone, sorting the weekdays", () => {
    expect(updateWateringSettingsRequestSchema.parse(valid)).toEqual({
      wateringWeekdays: [0, 3],
      timezone: "America/Los_Angeles",
    });
  });

  it("accepts every day of the week", () => {
    expect(parse({ ...valid, wateringWeekdays: [0, 1, 2, 3, 4, 5, 6] }).success).toBe(true);
  });

  it("stores an alias as its canonical name", () => {
    expect(updateWateringSettingsRequestSchema.parse({ ...valid, timezone: "US/Eastern" }).timezone).toBe("America/New_York");
  });

  it("rejects an empty weekday set", () => {
    expect(parse({ ...valid, wateringWeekdays: [] }).success).toBe(false);
  });

  it("rejects duplicate weekdays", () => {
    expect(parse({ ...valid, wateringWeekdays: [0, 0] }).success).toBe(false);
  });

  it("rejects weekdays outside 0–6 and non-integers", () => {
    for (const day of [-1, 7, 1.5, "1"]) {
      expect(parse({ ...valid, wateringWeekdays: [day] }).success, String(day)).toBe(false);
    }
  });

  it("rejects an unknown timezone", () => {
    expect(parse({ ...valid, timezone: "Mars/Olympus_Mons" }).success).toBe(false);
  });

  it("rejects a raw offset", () => {
    expect(parse({ ...valid, timezone: "+05:00" }).success).toBe(false);
  });

  it("requires both fields", () => {
    expect(parse({ wateringWeekdays: [0] }).success).toBe(false);
    expect(parse({ timezone: "UTC" }).success).toBe(false);
  });
});
