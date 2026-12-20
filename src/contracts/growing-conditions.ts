import { z } from "zod";

/** Optional facts about where and how a Plant lives. Every field may be left out. */
export const GROWING_CONDITION_OPTIONS = {
  light: { low: "Low light", medium: "Medium light", "bright-indirect": "Bright, indirect light", "direct-sun": "Direct sun" },
  potMaterial: { plastic: "Plastic", terracotta: "Terracotta", "glazed-ceramic": "Glazed ceramic", other: "Other" },
  potSize: { small: "Small (under 6 in)", medium: "Medium (6–10 in)", large: "Large (over 10 in)" },
  drainage: { "has-hole": "Has a drainage hole", "no-hole": "No drainage hole" },
} as const;

export const GROWING_CONDITION_LABELS = {
  light: "Light",
  potMaterial: "Pot material",
  potSize: "Pot size",
  drainage: "Drainage",
} as const satisfies Record<keyof typeof GROWING_CONDITION_OPTIONS, string>;

type Options = typeof GROWING_CONDITION_OPTIONS;
const keysOf = <K extends keyof Options>(k: K) =>
  z.enum(Object.keys(GROWING_CONDITION_OPTIONS[k]) as [keyof Options[K] & string, ...(keyof Options[K] & string)[]]);

export const growingConditionsSchema = z.object({
  light: keysOf("light").optional(),
  potMaterial: keysOf("potMaterial").optional(),
  potSize: keysOf("potSize").optional(),
  drainage: keysOf("drainage").optional(),
});
export type GrowingConditions = z.infer<typeof growingConditionsSchema>;

/** Readable facts for the Health Assessor, or null when nothing was recorded. */
export function describeGrowingConditions(conditions: GrowingConditions | null | undefined): Record<string, string> | null {
  if (!conditions) return null;
  const entries = (Object.keys(GROWING_CONDITION_OPTIONS) as (keyof Options)[]).flatMap((key) => {
    const value = conditions[key];
    if (!value) return [];
    const label = (GROWING_CONDITION_OPTIONS[key] as Record<string, string>)[value];
    return [[GROWING_CONDITION_LABELS[key].toLowerCase(), label.toLowerCase()] as const];
  });
  return entries.length ? Object.fromEntries(entries) : null;
}
