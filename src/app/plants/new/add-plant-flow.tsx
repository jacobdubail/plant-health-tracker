"use client";

import { upload } from "@vercel/blob/client";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { createPlantResponseSchema, type CreatePlantRequest } from "@/contracts/plants";
import {
  defaultCommonName,
  speciesCandidatesResponseSchema,
  type SpeciesCandidate,
} from "@/contracts/species";
import { resizeImage } from "@/lib/resize-image";

type Step =
  | { kind: "pick" }
  | { kind: "working"; message: string }
  | { kind: "choose"; photoPathname: string; previewUrl: string; suggestions: SpeciesCandidate[] };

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

  async function savePlant(request: CreatePlantRequest) {
    setError(null);
    const response = await fetch("/api/plants", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    if (!response.ok) {
      setError("Couldn't save the Plant. Try again.");
      return;
    }
    createPlantResponseSchema.parse(await response.json());
    router.push("/");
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
      {step.kind === "working" && (
        <p aria-live="polite" className="text-zinc-600">
          {step.message}
        </p>
      )}
      {step.kind === "choose" && (
        <ChooseSpecies
          previewUrl={step.previewUrl}
          suggestions={step.suggestions}
          onSave={(species, nickname) => savePlant({ species, nickname, photoPathname: step.photoPathname })}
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
  onSave: (species: SpeciesCandidate, nickname: string | undefined) => Promise<void>;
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
        await onSave(selected, nickname.trim() || undefined);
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

      <button
        type="submit"
        disabled={!selected || saving}
        className="rounded-full bg-green-700 px-5 py-3 font-medium text-white disabled:opacity-50"
      >
        {saving ? "Saving…" : "Add Plant"}
      </button>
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
