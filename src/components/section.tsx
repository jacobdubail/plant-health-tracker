import { useId, type ReactNode } from "react";

const CARD = "flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-6";
/** Field Journal: no box, a small-caps heading over a hairline rule. */
const JOURNAL = "flex flex-col gap-3 lg:gap-4";

/**
 * A titled block on a page (Plant page sections, Settings sections). `journal` turns the
 * card into an unboxed section under a small-caps heading, numbered when `number` is given.
 */
export function Section({
  title,
  journal = false,
  number,
  children,
}: {
  title: string;
  journal?: boolean;
  number?: string;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={journal ? JOURNAL : CARD}>
      <h2
        id={headingId}
        className={
          journal
            ? "flex items-baseline gap-2.5 border-b border-hairline pb-3 text-[11px] leading-none font-semibold tracking-[0.16em] text-subtle uppercase lg:mb-1 lg:gap-3 lg:pb-3.5"
            : "text-lg font-semibold"
        }
      >
        {journal && number && (
          <span aria-hidden className="font-serif text-[15px] font-normal tracking-normal text-leaf normal-case italic">
            {number}.
          </span>
        )}
        {title}
      </h2>
      {children}
    </section>
  );
}

