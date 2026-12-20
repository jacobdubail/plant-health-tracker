"use client";

import { useState } from "react";
import { defaultCommonName, speciesCandidatesResponseSchema, type SpeciesCandidate } from "@/contracts/species";

export function SpeciesOption({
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
      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${checked ? "border-green-700 bg-green-50" : "border-zinc-200 bg-background"}`}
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

/** Pl@ntNet name search; results are offered as Species options. */
export function SpeciesSearch({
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
