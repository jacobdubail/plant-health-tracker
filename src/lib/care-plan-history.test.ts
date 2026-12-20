import { describe, expect, it } from "vitest";
import { describeCarePlanHistory } from "./care-plan-history";

describe("describeCarePlanHistory", () => {
  it("states the first plan and then what each revision changed, newest first", () => {
    expect(
      describeCarePlanHistory([
        { on: "2026-12-19", intervalDays: 10, toleranceDays: 3, rationale: "Winter, slower growth." },
        { on: "2026-11-03", intervalDays: 7, toleranceDays: 2, rationale: "Typical for a pothos." },
      ]),
    ).toEqual([
      { on: "2026-12-19", change: "interval 7 → 10 days, tolerance 2 → 3", rationale: "Winter, slower growth." },
      { on: "2026-11-03", change: "Every 7 days ± 2", rationale: "Typical for a pothos." },
    ]);
  });

  it("names only the part that changed", () => {
    const [latest] = describeCarePlanHistory([
      { on: "2026-12-19", intervalDays: 7, toleranceDays: 1, rationale: "Drier air." },
      { on: "2026-11-03", intervalDays: 7, toleranceDays: 2, rationale: "Start." },
    ]);
    expect(latest.change).toBe("tolerance 2 → 1");
  });

  it("says so when a revision repeats the plan", () => {
    const [latest] = describeCarePlanHistory([
      { on: "2026-12-19", intervalDays: 1, toleranceDays: 0, rationale: "Same." },
      { on: "2026-11-03", intervalDays: 1, toleranceDays: 0, rationale: "Start." },
    ]);
    expect(latest.change).toBe("Every 1 day (unchanged)");
  });
});
