import { useId } from "react";
import {
  GROWING_CONDITION_LABELS,
  GROWING_CONDITION_OPTIONS,
  growingConditionsSchema,
  type GrowingConditions,
} from "@/contracts/growing-conditions";

const CONDITION_KEYS = Object.keys(GROWING_CONDITION_OPTIONS) as (keyof typeof GROWING_CONDITION_OPTIONS)[];

/** Optional; any field left at "Not sure" is simply not recorded. */
export function GrowingConditionsFields({
  defaults,
  open = false,
}: {
  defaults?: GrowingConditions | null;
  open?: boolean;
}) {
  const id = useId();
  return (
    <details open={open} className="rounded-xl border border-zinc-200 p-3">
      <summary className="cursor-pointer font-medium">Growing Conditions (optional)</summary>
      <p className="mt-1 text-sm text-zinc-600">Helps fit the Care Plan to where it lives.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {CONDITION_KEYS.map((key) => (
          <label key={key} htmlFor={`${id}-${key}`} className="flex flex-col gap-1">
            <span className="text-sm font-medium">{GROWING_CONDITION_LABELS[key]}</span>
            <select
              id={`${id}-${key}`}
              name={key}
              defaultValue={defaults?.[key] ?? ""}
              className="rounded-xl border border-zinc-300 bg-background px-3 py-2"
            >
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

/** Reads the fields above from a submitted form. */
export function readGrowingConditions(form: HTMLFormElement): GrowingConditions {
  const data = new FormData(form);
  return growingConditionsSchema.parse(
    Object.fromEntries(CONDITION_KEYS.flatMap((key) => (data.get(key) ? [[key, data.get(key)]] : []))),
  );
}
