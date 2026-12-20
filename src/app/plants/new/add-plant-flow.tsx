"use client";

import { upload } from "@vercel/blob/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { photoRejectionSchema, type HealthStatus, type PhotoRejection } from "@/contracts/health";
import { createPlantResponseSchema, type CreatePlantRequest, type CreatePlantResponse } from "@/contracts/plants";
import {
  defaultCommonName,
  speciesCandidatesResponseSchema,
  type SpeciesCandidate,
} from "@/contracts/species";
import { formatDay } from "@/lib/due-label";
import { resizeImage } from "@/lib/resize-image";
import { GrowingConditionsFields, LastWateredField, readPlantDetails } from "./plant-details-fields";

type Step =
  | { kind: "pick" }
  | { kind: "working"; message: string }
  | { kind: "choose"; photoPathname: string; previewUrl: string; suggestions: SpeciesCandidate[] }
  | { kind: "retake"; rejection: PhotoRejection; previewUrl: string }
  | { kind: "result"; result: CreatePlantResponse; previewUrl: string };

export function AddPlantFlow({ photoPrefix }: { photoPrefix: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: "pick" });
  const [error, setError] = useState<string | null>(null);

  async function handlePhoto(file: File) {
    setError(null);
    try {
      setStep({ kind: "working", message: "Preparing photo…" });
      const photo = await resizeImage(file);
      setStep({ kind: "working", message: "Uploading…" });
      const blob = await upload(`${photoPrefix}${crypto.randomUUID()}.jpg`, photo, {
        access: "private",
        handleUploadUrl: "/api/uploads",
        contentType: "image/jpeg",
      });
      setStep({ kind: "working", message: "Identifying Species…" });
      const response = await fetch("/api/species/identify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ photoPathname: blob.pathname }),
      });
      if (!response.ok) throw new Error("Identification failed. Try again, or search by name below.");
      const { candidates } = speciesCandidatesResponseSchema.parse(await response.json());
      setStep({ kind: "choose", photoPathname: blob.pathname, previewUrl: URL.createObjectURL(photo), suggestions: candidates });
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
    setStep({ kind: "result", result: createPlantResponseSchema.parse(body), previewUrl });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {step.kind === "pick" && <PhotoPicker onPhoto={handlePhoto} />}
      {step.kind === "retake" && (
        <RetakePrompt rejection={step.rejection} previewUrl={step.previewUrl} onRetake={() => setStep({ kind: "pick" })} />
      )}
      {step.kind === "result" && <FirstCheckInResult result={step.result} previewUrl={step.previewUrl} />}
      {step.kind === "working" && (
        <p aria-live="polite" className="text-zinc-600">
          {step.message}
        </p>
      )}
      {step.kind === "choose" && (
        <ChooseSpecies
          previewUrl={step.previewUrl}
          suggestions={step.suggestions}
          onSave={(species, nickname, details) =>
            savePlant({ species, nickname, photoPathname: step.photoPathname, ...details }, step.previewUrl)
          }
        />
      )}
      <p className="text-xs text-zinc-500">
        Species suggestions by{" "}
        <a href="https://plantnet.org" className="underline" target="_blank" rel="noreferrer">
          Pl@ntNet
        </a>
        .
      </p>
    </div>
  );
}

function PhotoPicker({ onPhoto }: { onPhoto: (file: File) => void }) {
  const cameraId = useId();
  const galleryId = useId();
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onPhoto(file);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-zinc-600">Take a photo of the whole Plant, or choose one you already have.</p>
      {/*
        Android 14+ Chrome routes a plain image input to the system photo picker, which has
        no camera option. `capture` opens the camera directly, so the camera gets its own
        input. Hidden on mouse-driven devices, where `capture` is ignored.
      */}
      <label
        htmlFor={cameraId}
        className="flex h-40 cursor-pointer items-center justify-center rounded-2xl border-2 border-dashed border-zinc-300 bg-white text-lg font-medium focus-within:ring-2 focus-within:ring-green-600 pointer-fine:hidden"
      >
        Take a photo
        <input id={cameraId} type="file" accept="image/*" capture="environment" className="sr-only" onChange={pick} />
      </label>
      <label
        htmlFor={galleryId}
        className="flex cursor-pointer items-center justify-center rounded-2xl border border-zinc-300 bg-white py-3 font-medium focus-within:ring-2 focus-within:ring-green-600 pointer-fine:h-40 pointer-fine:border-2 pointer-fine:border-dashed pointer-fine:text-lg"
      >
        Choose a photo
        <input id={galleryId} type="file" accept="image/*" className="sr-only" onChange={pick} />
      </label>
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
          <p className="text-zinc-600">No match from the photo. Search by name below.</p>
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
          className="rounded-xl border border-zinc-300 px-3 py-2"
        />
        <span className="text-xs text-zinc-500">Leave blank to use the common name.</span>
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
        <p aria-live="polite" className="-mt-3 text-center text-sm text-zinc-600">
          Looking over the photo. This can take up to half a minute.
        </p>
      )}
    </form>
  );
}

function SpeciesOption({
  species,
  checked,
  onSelect,
  highlight = false,
}: {
  species: SpeciesCandidate;
  checked: boolean;
  onSelect: (species: SpeciesCandidate) => void;
  highlight?: boolean;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${checked ? "border-green-700 bg-green-50" : "border-zinc-200 bg-white"}`}
    >
      <input type="radio" name="species" checked={checked} onChange={() => onSelect(species)} className="mt-1" />
      <span className="flex flex-col">
        <span className={highlight ? "font-semibold" : "font-medium"}>{defaultCommonName(species)}</span>
        <span className="text-sm italic text-zinc-600">{species.scientificName}</span>
      </span>
      {species.confidence !== null && (
        <span className="ml-auto text-sm tabular-nums text-zinc-600">{Math.round(species.confidence * 100)}%</span>
      )}
    </label>
  );
}

function SpeciesSearch({
  selected,
  onSelect,
}: {
  selected: SpeciesCandidate | null;
  onSelect: (species: SpeciesCandidate) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SpeciesCandidate[] | null>(null);
  const [searching, setSearching] = useState(false);

  async function search() {
    if (query.trim().length < 2) return;
    setSearching(true);
    try {
      const response = await fetch(`/api/species/search?q=${encodeURIComponent(query.trim())}`);
      setResults(response.ok ? speciesCandidatesResponseSchema.parse(await response.json()).candidates : []);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="font-medium">Not right? Search by scientific name</span>
      <div className="flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void search();
            }
          }}
          placeholder="e.g. Epipremnum aureum"
          aria-label="Scientific name"
          className="flex-1 rounded-xl border border-zinc-300 px-3 py-2"
        />
        <button type="button" onClick={search} disabled={searching} className="rounded-xl bg-zinc-900 px-4 text-white">
          {searching ? "…" : "Search"}
        </button>
      </div>
      {results?.length === 0 && <p className="text-sm text-zinc-600">No Species found.</p>}
      {results?.map((s) => (
        <SpeciesOption
          key={s.scientificName}
          species={s}
          checked={selected?.scientificName === s.scientificName}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function RetakePrompt({
  rejection,
  previewUrl,
  onRetake,
}: {
  rejection: PhotoRejection;
  previewUrl: string;
  onRetake: () => void;
}) {
  return (
    <section role="alert" className="flex flex-col gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
      <img src={previewUrl} alt="The rejected photo" className="max-h-56 w-full rounded-2xl object-cover opacity-60" />
      <div className="rounded-xl bg-amber-50 p-4 text-amber-900">
        <p className="font-medium">
          {rejection.verdict === "wrong_plant" ? "This looks like a different plant" : "This photo can't be used"}
        </p>
        <p className="mt-1 text-sm">{rejection.reason}</p>
        <p className="mt-2 text-sm">Nothing was saved.</p>
      </div>
      <button type="button" onClick={onRetake} className="rounded-full bg-green-700 px-5 py-3 font-medium text-white">
        Retake photo
      </button>
    </section>
  );
}

const STATUS_STYLES: Record<HealthStatus, { label: string; className: string }> = {
  thriving: { label: "Thriving", className: "bg-green-100 text-green-900" },
  ok: { label: "OK", className: "bg-lime-100 text-lime-900" },
  struggling: { label: "Struggling", className: "bg-amber-100 text-amber-900" },
  critical: { label: "Critical", className: "bg-red-100 text-red-900" },
};

function FirstCheckInResult({ result, previewUrl }: { result: CreatePlantResponse; previewUrl: string }) {
  const { plant, firstCheckIn } = result;
  const { assessment, carePlan, recommendations } = firstCheckIn;
  const status = STATUS_STYLES[assessment.status];
  return (
    <section className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
        <img src={previewUrl} alt="" className="size-20 rounded-2xl object-cover" />
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">{plant.nickname} added</h2>
          <p className="text-sm italic text-zinc-600">{plant.species.scientificName}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h3 className="text-sm font-medium text-zinc-500">Care Plan</h3>
        <p className="mt-1 text-lg font-semibold">
          Water every {carePlan.intervalDays} {carePlan.intervalDays === 1 ? "day" : "days"}
          {carePlan.toleranceDays > 0 && <span className="font-normal text-zinc-600"> ± {carePlan.toleranceDays}</span>}
        </p>
        <p className="mt-1 text-sm text-zinc-600">{carePlan.rationale}</p>
        {plant.watering && (
          <p className="mt-3 text-sm">
            <span className="text-zinc-500">First Watering: </span>
            <span className="font-medium">{formatDay(plant.watering.dueOn)}</span>
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-medium">Health</h3>
          <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${status.className}`}>{status.label}</span>
        </div>
        <p className="text-zinc-700">{assessment.summary}</p>
        {assessment.issues.length > 0 && (
          <ul className="flex flex-col gap-2">
            {assessment.issues.map((issue, i) => (
              <li key={i} className="rounded-xl border border-zinc-200 bg-white p-3">
                <p className="font-medium">{issue.title}</p>
                <p className="text-sm text-zinc-600">{issue.detail}</p>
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
              <li key={r.id} className="rounded-xl border border-green-200 bg-green-50 p-3">
                <p className="font-medium">{r.title}</p>
                <p className="text-sm text-zinc-700">{r.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link href="/" className="rounded-full bg-green-700 px-5 py-3 text-center font-medium text-white">
        Done
      </Link>
    </section>
  );
}
