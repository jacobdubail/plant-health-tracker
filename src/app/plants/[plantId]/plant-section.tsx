import { useId, type ReactNode } from "react";

/** A titled block on the Plant page. Later sections (Check-ins, Recommendations, Care Notes) reuse it. */
export function PlantSection({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-background p-4 sm:p-6">
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}
