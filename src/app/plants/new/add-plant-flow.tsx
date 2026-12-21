"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { HealthStatusBadge } from "@/components/health-status";
import { PhotoPicker } from "@/components/photo-picker";
import { RetakePrompt } from "@/components/retake-prompt";
import { SpeciesOption, SpeciesSearch } from "@/components/species-picker";
import { photoRejectionSchema, type PhotoRejection } from "@/contracts/health";
import { createPlantResponseSchema, type CreatePlantRequest, type CreatePlantResponse } from "@/contracts/plants";
import {
  defaultCommonName,
  speciesCandidatesResponseSchema,
  type SpeciesCandidate,
} from "@/contracts/species";
import { formatDay } from "@/lib/due-label";
import type { PhotoVariantFormat } from "@/lib/photo-variants";
import { uploadPhoto } from "@/lib/upload-photo";
import { GrowingConditionsFields } from "@/components/growing-conditions-fields";
import { LastWateredField, readPlantDetails } from "./plant-details-fields";

type Step =
  | { kind: "pick" }
  | { kind: "working"; message: string }
  | {
      kind: "choose";
      photoPathname: string;
      photoVariants: PhotoVariantFormat | null;
      previewUrl: string;
      suggestions: SpeciesCandidate[];
    }
  | { kind: "retake"; rejection: PhotoRejection; previewUrl: string }
  | { kind: "result"; result: CreatePlantResponse; previewUrl: string };

export function AddPlantFlow({ photoPrefix }: { photoPrefix: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "pick" });
  const [error, setError] = useState<string | null>(null);

  async function handlePhoto(file: File) {
    setError(null);
    try {
      const { photo, pathname, variants } = await uploadPhoto(file, photoPrefix, (message) => setStep({ kind: "working", message }));
      setStep({ kind: "working", message: "Identifying Species…" });
      const response = await fetch("/api/species/identify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ photoPathname: pathname }),
      });
      if (!response.ok) throw new Error("Identification failed. Try again, or search by name below.");
      const { candidates } = speciesCandidatesResponseSchema.parse(await response.json());
      setStep({
        kind: "choose",
        photoPathname: pathname,
        photoVariants: variants,
        previewUrl: URL.createObjectURL(photo),
        suggestions: candidates,
      });
    } catch (e) {
      setError((e as Error).message);
      setStep({ kind: "pick" });
    }
  }

  /** Adding a Plant is its first Check-in: the photo is assessed before anything is saved. */
  async function savePlant(request: CreatePlantRequest, previewUrl: string) {
    setError(null);
    const response = await fetch("/api/plants", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    const body: unknown = await response.json().catch(() => null);
    if (response.status === 422) {
      const rejection = photoRejectionSchema.safeParse(body);
      if (rejection.success) {
        setStep({ kind: "retake", rejection: rejection.data, previewUrl });
        return;
      }
    }
    if (!response.ok) {
      setError(
        response.status === 502
          ? "Couldn't check the Plant's health just now. Try again in a moment."
          : "Couldn't save the Plant. Try again.",
      );
      return;
    }
    const result = createPlantResponseSchema.parse(body);
    setStep({ kind: "result", result, previewUrl });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-200">
          {error}
        </p>
      )}
      {step.kind === "pick" && <PhotoPicker onPhoto={handlePhoto} />}
      {step.kind === "retake" && (
        <RetakePrompt rejection={step.rejection} previewUrl={step.previewUrl} onRetake={() => setStep({ kind: "pick" })} />
      )}
      {step.kind === "result" && (
        <FirstCheckInResult result={step.result} previewUrl={step.previewUrl} onConfirm={() => {
          URL.revokeObjectURL(step.previewUrl);
          setError(null);
          setStep({ kind: "pick" });
        }} />
      )}
      {step.kind === "working" && (
        <p aria-live="polite" className="text-muted">
          {step.message}
        </p>
      )}
      {step.kind === "choose" && (
        <ChooseSpecies
          previewUrl={step.previewUrl}
          suggestions={step.suggestions}
          onSave={(species, nickname, details) =>
            savePlant(
              { species, nickname, photoPathname: step.photoPathname, photoVariants: step.photoVariants, ...details },
              step.previewUrl,
            )
          }
        />
      )}
      <p className="text-xs text-subtle">
        Species suggestions by{" "}
        <a href="https://plantnet.org" className="underline" target="_blank" rel="noreferrer">
          Pl@ntNet
        </a>
        .
      </p>
    </div>
  );
}

function ChooseSpecies({
  previewUrl,
  suggestions,
  onSave,
}: {
  previewUrl: string;
  suggestions: SpeciesCandidate[];
  onSave: (
    species: SpeciesCandidate,
    nickname: string | undefined,
    details: ReturnType<typeof readPlantDetails>,
  ) => Promise<void>;
}) {
  const [selected, setSelected] = useState<SpeciesCandidate | null>(suggestions[0] ?? null);
  const [nickname, setNickname] = useState(suggestions[0] ? defaultCommonName(suggestions[0]) : "");
  const nicknameEdited = useRef(false);
  const [saving, setSaving] = useState(false);

  function select(species: SpeciesCandidate) {
    setSelected(species);
    if (!nicknameEdited.current) setNickname(defaultCommonName(species));
  }

  const [top, ...alternatives] = suggestions;

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!selected) return;
        setSaving(true);
        await onSave(selected, nickname.trim() || undefined, readPlantDetails(e.currentTarget));
        setSaving(false);
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
      <img src={previewUrl} alt="Your photo" className="max-h-72 w-full rounded-2xl object-cover" />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-medium">Which Species is it?</legend>
        {top ? (
          <SpeciesOption species={top} checked={selected === top} onSelect={select} highlight />
        ) : (
          <p className="text-muted">No match from the photo. Search by name below.</p>
        )}
        {alternatives.map((s) => (
          <SpeciesOption key={s.scientificName} species={s} checked={selected === s} onSelect={select} />
        ))}
      </fieldset>

      <SpeciesSearch selected={selected} onSelect={select} />

      <label className="flex flex-col gap-1">
        <span className="font-medium">Nickname</span>
        <input
          value={nickname}
          onChange={(e) => {
            nicknameEdited.current = true;
            setNickname(e.target.value);
          }}
          maxLength={80}
          placeholder={selected ? defaultCommonName(selected) : ""}
          className="rounded-xl border border-border-strong px-3 py-2"
        />
        <span className="text-xs text-subtle">Leave blank to use the common name.</span>
      </label>

      <LastWateredField />
      <GrowingConditionsFields />

      <button
        type="submit"
        disabled={!selected || saving}
        className="rounded-full bg-green-700 px-5 py-3 font-medium text-white disabled:opacity-50"
      >
        {saving ? "Checking its health…" : "Add Plant"}
      </button>
      {saving && (
        <p aria-live="polite" className="-mt-3 text-center text-sm text-muted">
          Looking over the photo. This can take up to half a minute.
        </p>
      )}
    </form>
  );
}

function FirstCheckInResult({ result, previewUrl, onConfirm }: { result: CreatePlantResponse; previewUrl: string; onConfirm: () => void }) {
  const { plant, firstCheckIn } = result;
  const { assessment, carePlan, recommendations } = firstCheckIn;
  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
        <img src={previewUrl} alt="" className="size-20 rounded-2xl object-cover" />
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">{plant.nickname} added</h2>
          <p className="text-sm italic text-muted">{plant.species.scientificName}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-surface p-4 shadow-sm">
        <h3 className="text-sm font-medium text-subtle">Care Plan</h3>
        <p className="mt-1 text-lg font-semibold">
          Water every {carePlan.intervalDays} {carePlan.intervalDays === 1 ? "day" : "days"}
          {carePlan.toleranceDays > 0 && <span className="font-normal text-muted"> ± {carePlan.toleranceDays}</span>}
        </p>
        <p className="mt-1 text-sm text-muted">{carePlan.rationale}</p>
        {plant.watering && (
          <p className="mt-3 text-sm">
            <span className="text-subtle">First Watering: </span>
            <span className="font-medium">{formatDay(plant.watering.dueOn)}</span>
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-medium">Health</h3>
          <HealthStatusBadge status={assessment.status} />
        </div>
        <p className="text-muted">{assessment.summary}</p>
        {assessment.issues.length > 0 && (
          <ul className="flex flex-col gap-2">
            {assessment.issues.map((issue, i) => (
              <li key={i} className="rounded-xl border border-border bg-surface p-3">
                <p className="font-medium">{issue.title}</p>
                <p className="text-sm text-muted">{issue.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {recommendations.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="font-medium">Recommendations</h3>
          <ul className="flex flex-col gap-2">
            {recommendations.map((r) => (
              <li key={r.id} className="rounded-xl border border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/40 p-3">
                <p className="font-medium">{r.title}</p>
                <p className="text-sm text-muted">{r.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button type="button" onClick={onConfirm} className="rounded-full bg-green-700 px-5 py-3 text-center font-medium text-white">
        Add another Plant
      </button>
    </section>
  );
}
