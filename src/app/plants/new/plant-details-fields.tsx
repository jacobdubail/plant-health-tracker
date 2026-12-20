import { useId } from "react";
import {
  GROWING_CONDITION_LABELS,
  GROWING_CONDITION_OPTIONS,
  growingConditionsSchema,
  type GrowingConditions,
} from "@/contracts/growing-conditions";
import { LAST_WATERED_ANSWERS, type LastWateredAnswer } from "@/domain/first-watering";

const LAST_WATERED_LABELS: Record<LastWateredAnswer, string> = {
  today: "Today",
  "few-days-ago": "2–3 days ago",
  "week-or-more": "A week or more",
  "not-sure": "Not sure",
};

const CONDITION_KEYS = Object.keys(GROWING_CONDITION_OPTIONS) as (keyof typeof GROWING_CONDITION_OPTIONS)[];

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

/** Optional; any field left blank is simply not recorded. */
export function GrowingConditionsFields() {
  const id = useId();
  return (
    <details className="rounded-xl border border-zinc-200 p-3">
      <summary className="cursor-pointer font-medium">Growing Conditions (optional)</summary>
      <p className="mt-1 text-sm text-zinc-600">Helps fit the Care Plan to where it lives.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {CONDITION_KEYS.map((key) => (
          <label key={key} htmlFor={`${id}-${key}`} className="flex flex-col gap-1">
            <span className="text-sm font-medium">{GROWING_CONDITION_LABELS[key]}</span>
            <select id={`${id}-${key}`} name={key} defaultValue="" className="rounded-xl border border-zinc-300 bg-background px-3 py-2">
              <option value="">Not sure</option>
              {Object.entries(GROWING_CONDITION_OPTIONS[key]).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </details>
  );
}

/** Reads both fields from the submitted form. */
export function readPlantDetails(form: HTMLFormElement): {
  lastWatered: LastWateredAnswer;
  growingConditions: GrowingConditions;
} {
  const data = new FormData(form);
  const conditions = Object.fromEntries(CONDITION_KEYS.flatMap((key) => (data.get(key) ? [[key, data.get(key)]] : [])));
  return {
    lastWatered: data.get("lastWatered") as LastWateredAnswer,
    growingConditions: growingConditionsSchema.parse(conditions),
  };
}
