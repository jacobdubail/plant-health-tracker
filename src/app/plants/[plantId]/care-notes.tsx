import type { ReactNode } from "react";
import type { LocalDate } from "@/domain/local-date";
import { formatDay } from "@/lib/due-label";

export interface DatedCareNote {
  id: string;
  body: string;
  on: LocalDate;
  recommendationTitle: string | null;
}

/** `children` (the add form) first, then notes newest first; a note written when marking a Recommendation done names it. */
export function CareNotes({ notes, children }: { notes: DatedCareNote[]; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      {children}
      {!children && notes.length === 0 && <p className="text-muted">No Care Notes.</p>}
      {notes.length > 0 && (
        <ul className="flex flex-col divide-y divide-border lg:divide-hairline lg:border-b lg:border-hairline">
          {notes.map((note) => (
            <li key={note.id} className="flex flex-col gap-1 py-2 lg:grid lg:grid-cols-[92px_1fr] lg:gap-4 lg:py-3.5">
              <span className="text-sm text-subtle lg:text-[15px]">
                <time dateTime={note.on}>{formatDay(note.on)}</time>
                {note.recommendationTitle && <span className="lg:hidden"> · Done: {note.recommendationTitle}</span>}
              </span>
              <div>
                <p className="whitespace-pre-line lg:text-[15px]">{note.body}</p>
                {note.recommendationTitle && <p className="hidden text-sm text-muted lg:block">Done: {note.recommendationTitle}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
