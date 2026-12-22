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
        <ul className="flex flex-col divide-y divide-hairline border-b border-hairline">
          {notes.map((note) => (
            <li key={note.id} className="grid grid-cols-[88px_1fr] gap-3 py-3 text-[15px] lg:grid-cols-[92px_1fr] lg:gap-4 lg:py-3.5">
              <span className="text-subtle">
                <time dateTime={note.on}>{formatDay(note.on)}</time>
              </span>
              <div>
                <p className="whitespace-pre-line">{note.body}</p>
                {note.recommendationTitle && <p className="text-sm text-muted">Done: {note.recommendationTitle}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
