"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useRef, useState, type ReactNode } from "react";
import { CheckIcon, DropIcon } from "@/components/icons";
import type { LogWateringsRequest } from "@/contracts/waterings";

/** `watered` covers the confirmation, the fade, and the wait for the refresh that drops the Plant. */
type PlateState = "saving" | "watered" | "error";

export interface DuePlant {
  id: string;
  nickname: string;
}

interface TodayWaterings {
  duePlants: readonly DuePlant[];
  states: Readonly<Record<string, PlateState>>;
  water: (plants: readonly DuePlant[]) => Promise<void>;
}

const TodayWateringsContext = createContext<TodayWaterings | null>(null);

function useTodayWaterings(): TodayWaterings {
  const value = use(TodayWateringsContext);
  if (!value) throw new Error("Must be rendered inside TodayWateringsProvider");
  return value;
}

/** How long a watered plate stays before the refresh: the `delay-1000 duration-500` fade in `DuePlate`. */
const CONFIRM_AND_FADE_MS = 1500;

/**
 * Shares Watering progress between the plates in Today and "Watered all due". The page is
 * refreshed once every plate in progress has faded, so one plate's refresh never cuts
 * another's confirmation short.
 */
export function TodayWateringsProvider({ duePlants, children }: { duePlants: readonly DuePlant[]; children: ReactNode }) {
  const router = useRouter();
  const [states, setStates] = useState<Readonly<Record<string, PlateState>>>({});
  const [announcement, setAnnouncement] = useState("");
  const inProgress = useRef(0);
  const needsRefresh = useRef(false);

  // Forget Plants that are no longer due. This state outlives navigation, so a Plant whose
  // Watering is undone elsewhere would otherwise come back still hidden.
  const stillDue = Object.entries(states).filter(([id]) => duePlants.some((p) => p.id === id));
  if (stillDue.length < Object.keys(states).length) setStates(Object.fromEntries(stillDue));

  async function water(plants: readonly DuePlant[]) {
    const setAll = (state: PlateState) =>
      setStates((current) => ({ ...current, ...Object.fromEntries(plants.map((p) => [p.id, state])) }));
    const subject = plants.length === 1 ? plants[0].nickname : `${plants.length} Plants`;

    inProgress.current += 1;
    setAll("saving");
    const request: LogWateringsRequest = { plantIds: plants.map((p) => p.id) };
    const response = await fetch("/api/waterings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    }).catch(() => null);

    if (response?.ok) {
      needsRefresh.current = true;
      setAll("watered");
      setAnnouncement(`Logged Watering for ${subject}.`);
      await new Promise((resolve) => setTimeout(resolve, CONFIRM_AND_FADE_MS));
    } else {
      setAll("error");
      setAnnouncement(`Couldn't log Watering for ${subject}. Try again.`);
    }

    inProgress.current -= 1;
    if (inProgress.current === 0 && needsRefresh.current) {
      needsRefresh.current = false;
      router.refresh();
    }
  }

  return (
    <TodayWateringsContext value={{ duePlants, states, water }}>
      {children}
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </TodayWateringsContext>
  );
}

/** Logs a Watering for every due Plant not already being logged. */
export function WaterAllDueButton() {
  const { duePlants, states, water } = useTodayWaterings();
  const remaining = duePlants.filter((p) => states[p.id] === undefined || states[p.id] === "error");
  if (duePlants.length === 0) return null;
  const failed = remaining.some((p) => states[p.id] === "error");
  return (
    <button
      type="button"
      onClick={() => water(remaining)}
      disabled={remaining.length === 0}
      className={`relative inline-flex items-center gap-1.5 text-[13px] font-semibold before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:opacity-50 ${failed ? "text-danger" : "text-leaf"}`}
    >
      <DropIcon />
      {failed ? "Couldn't save. Retry all" : "Watered all due"}
    </button>
  );
}

/**
 * A due Plant's plate: `photo` with a round Watered button on it (36px, 44px tap area), and
 * the caption as `children`. Once logged, it is checked off and inert, then fades out. It
 * keeps its space until the refresh so other plates don't move under a finger mid-tap.
 */
export function DuePlate({ plant, photo, children }: { plant: DuePlant; photo: ReactNode; children: ReactNode }) {
  const { states, water } = useTodayWaterings();
  const state = states[plant.id];
  const watered = state === "watered";
  const failed = state === "error";
  return (
    <li inert={watered} className={`min-w-0 ${watered ? "opacity-0 transition-opacity delay-1000 duration-500" : ""}`}>
      <div className="relative">
        <div className={watered ? "opacity-40 transition-opacity duration-200" : ""}>{photo}</div>
        {watered ? (
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-12 place-items-center rounded-full bg-primary text-on-primary shadow-md shadow-black/40">
              <CheckIcon className="size-6" />
            </span>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => water([plant])}
            disabled={state === "saving"}
            aria-label={failed ? `Retry logging Watering for ${plant.nickname}` : `Log Watering for ${plant.nickname}`}
            title={failed ? "Couldn't save. Tap to retry." : "Watered"}
            className={`absolute right-2 bottom-2 grid size-9 place-items-center rounded-full text-background shadow-md shadow-black/40 before:absolute before:-inset-1 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 ${failed ? "bg-danger" : "bg-foreground"}`}
          >
            {failed ? (
              <span className="text-sm font-bold">!</span>
            ) : (
              <DropIcon className={`size-3.5 ${state === "saving" ? "animate-pulse" : ""}`} />
            )}
          </button>
        )}
      </div>
      {children}
    </li>
  );
}
