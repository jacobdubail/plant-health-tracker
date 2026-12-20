import { readGrowingConditions } from "@/components/growing-conditions-fields";
import type { GrowingConditions } from "@/contracts/growing-conditions";
import { LAST_WATERED_ANSWERS, type LastWateredAnswer } from "@/domain/first-watering";

const LAST_WATERED_LABELS: Record<LastWateredAnswer, string> = {
  today: "Today",
  "few-days-ago": "2–3 days ago",
  "week-or-more": "A week or more",
  "not-sure": "Not sure",
};

/** Required: seeds the first Watering. */
export function LastWateredField() {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-medium">When did you last water it?</legend>
      <div className="grid grid-cols-2 gap-2">
        {LAST_WATERED_ANSWERS.map((answer) => (
          <label key={answer} className="flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 p-3 has-checked:border-green-700">
            <input type="radio" name="lastWatered" value={answer} required />
            {LAST_WATERED_LABELS[answer]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Reads the last-watered answer and Growing Conditions from the submitted form. */
export function readPlantDetails(form: HTMLFormElement): {
  lastWatered: LastWateredAnswer;
  growingConditions: GrowingConditions;
} {
  return {
    lastWatered: new FormData(form).get("lastWatered") as LastWateredAnswer,
    growingConditions: readGrowingConditions(form),
  };
}
