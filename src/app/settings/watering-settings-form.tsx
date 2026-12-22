"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { wateringSettingsResponseSchema, type UpdateWateringSettingsRequest } from "@/contracts/settings";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

interface Props {
  wateringWeekdays: number[];
  timezone: string;
  timeZones: string[];
}

const sameDays = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((d) => b.includes(d));

/** Saves Watering Days and timezone, then refreshes so every due date re-snaps. */
export function WateringSettingsForm({ wateringWeekdays, timezone, timeZones }: Props) {
  const router = useRouter();
  const [saved, setSaved] = useState({ wateringWeekdays, timezone });
  const [days, setDays] = useState(wateringWeekdays);
  const [zone, setZone] = useState(timezone);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const saving = state === "saving";
  const dirty = !sameDays(days, saved.wateringWeekdays) || zone !== saved.timezone;

  function toggle(day: number) {
    setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day]));
    setState("idle");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    const body: UpdateWateringSettingsRequest = { wateringWeekdays: days, timezone: zone };
    const response = await fetch("/api/settings", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!response?.ok) {
      setState("error");
      return;
    }
    const next = wateringSettingsResponseSchema.parse(await response.json());
    setSaved(next);
    setDays(next.wateringWeekdays);
    setZone(next.timezone);
    setState("saved");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <fieldset disabled={saving} className="flex flex-col gap-2">
        <legend className="mb-2 font-medium">Watering Days</legend>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((name, day) => (
            <label
              key={name}
              className="cursor-pointer rounded-full has-disabled:cursor-not-allowed has-disabled:opacity-50 border border-border-strong px-3 py-1.5 text-sm font-medium has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:ring-2 has-focus-visible:ring-primary"
            >
              <input type="checkbox" className="sr-only" checked={days.includes(day)} onChange={() => toggle(day)} />
              <abbr title={name} className="no-underline">
                {name.slice(0, 3)}
              </abbr>
            </label>
          ))}
        </div>
        <p className="text-sm text-muted">Plants due near a Watering Day move onto it.</p>
      </fieldset>

      <label className="flex flex-col gap-2">
        <span className="font-medium">Timezone</span>
        <select
          value={zone}
          disabled={saving}
          onChange={(event) => {
            setZone(event.target.value);
            setState("idle");
          }}
          className="rounded-lg border border-border-strong bg-background px-3 py-2"
        >
          {timeZones.map((tz) => (
            <option key={tz} value={tz}>
              {tz.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={!dirty || days.length === 0 || saving}
          className="rounded-full bg-primary px-4 py-2 font-medium text-on-primary disabled:opacity-50"
        >
          {state === "saving" ? "Saving…" : "Save"}
        </button>
        <p aria-live="polite" className="text-sm text-muted">
          {days.length === 0
            ? "Pick at least one Watering Day."
            : state === "saved"
              ? "Saved. Due dates are updated."
              : state === "error"
                ? "Couldn't save. Try again."
                : ""}
        </p>
      </div>
    </form>
  );
}
