import { useId, type ReactNode } from "react";

const CARD = "flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-6";
/** Desktop Field Journal: no box, a small-caps heading over a hairline rule. */
const JOURNAL = "lg:gap-4 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0";

/**
 * A titled block on a page (Plant page sections, Settings sections). `journal` turns the
 * card into an unboxed section under a small-caps heading on desktop (`lg`+), numbered when
 * `number` is given; phones keep the card.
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
    <section aria-labelledby={headingId} className={journal ? `${CARD} ${JOURNAL}` : CARD}>
      <h2
        id={headingId}
        className={
          journal
            ? "text-lg font-semibold lg:mb-1 lg:flex lg:items-baseline lg:gap-3 lg:border-b lg:border-hairline lg:pb-3.5 lg:text-[11px] lg:leading-none lg:tracking-[0.16em] lg:text-subtle lg:uppercase"
            : "text-lg font-semibold"
        }
      >
        {journal && number && (
          <span aria-hidden className="hidden font-serif text-[15px] font-normal tracking-normal text-leaf normal-case italic lg:inline">
            {number}.
          </span>
        )}
        {title}
      </h2>
      {children}
    </section>
  );
}

