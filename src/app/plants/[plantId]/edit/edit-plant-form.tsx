"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { GrowingConditionsFields, readGrowingConditions } from "@/components/growing-conditions-fields";
import { SpeciesSearch } from "@/components/species-picker";
import type { PlantDetails, UpdatePlantRequest } from "@/contracts/plants";
import { defaultCommonName, type SpeciesCandidate } from "@/contracts/species";

export function EditPlantForm({ plant }: { plant: PlantDetails }) {
  const router = useRouter();
  /** Null keeps the current Species. */
  const [species, setSpecies] = useState<SpeciesCandidate | null>(null);
  const [nickname, setNickname] = useState(plant.nickname);
  // A nickname still at its Species' default follows a Species change until the owner types one.
  const nicknameFollowsSpecies = useRef(plant.nickname === defaultCommonName(plant.species));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function selectSpecies(next: SpeciesCandidate | null) {
    setSpecies(next);
    if (nicknameFollowsSpecies.current) setNickname(defaultCommonName(next ?? plant.species));
  }

  async function save(form: HTMLFormElement) {
    setSaving(true);
    setError(null);
    const request: UpdatePlantRequest = {
      // Blank lets the server use the stored Species' common name, which a search result may lack.
      nickname: species && nicknameFollowsSpecies.current ? "" : nickname,
      growingConditions: readGrowingConditions(form),
      ...(species && species.scientificName !== plant.species.scientificName ? { species } : {}),
    };
    const response = await fetch(`/api/plants/${plant.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    if (!response.ok) {
      setError(response.status === 404 ? "This Plant no longer exists." : "Couldn't save the changes. Try again.");
      setSaving(false);
      return;
    }
    router.replace(`/plants/${plant.id}`);
  }

  const shownSpecies = species ?? plant.species;

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void save(e.currentTarget);
      }}
    >
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200">
          {error}
        </p>
      )}

      <label className="flex flex-col gap-1">
        <span className="font-medium">Nickname</span>
        <input
          value={nickname}
          onChange={(e) => {
            nicknameFollowsSpecies.current = false;
            setNickname(e.target.value);
          }}
          maxLength={80}
          placeholder={defaultCommonName(shownSpecies)}
          className="rounded-xl border border-border-strong px-3 py-2"
        />
        <span className="text-xs text-subtle">Leave blank to use the common name.</span>
      </label>

      <div className="flex flex-col gap-2">
        <span className="font-medium">Species</span>
        <div className="flex items-start gap-3 rounded-xl border border-border p-3">
          <span className="flex flex-col">
            <span className="font-medium">{defaultCommonName(shownSpecies)}</span>
            <span className="text-sm italic text-muted">{shownSpecies.scientificName}</span>
          </span>
          {species && (
            <button type="button" onClick={() => selectSpecies(null)} className="ml-auto text-sm text-muted underline">
              Keep {plant.species.scientificName}
            </button>
          )}
        </div>
        <SpeciesSearch selected={species} onSelect={selectSpecies} />
        <p className="text-xs text-subtle">
          Species search by{" "}
          <a href="https://plantnet.org" className="underline" target="_blank" rel="noreferrer">
            Pl@ntNet
          </a>
          .
        </p>
      </div>

      <GrowingConditionsFields defaults={plant.growingConditions} open />

      <p className="text-sm text-muted">The next Check-in&apos;s Health Assessment uses these details.</p>

      <button
        type="submit"
        disabled={saving}
        className="rounded-full bg-green-700 px-5 py-3 font-medium text-white disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
