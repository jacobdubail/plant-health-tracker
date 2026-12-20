import { formatDay } from "@/lib/due-label";
import type { LocalDate } from "@/domain/local-date";
import { CareNoteForm } from "./care-note-form";

export interface DatedCareNote {
  id: string;
  body: string;
  on: LocalDate;
  recommendationTitle: string | null;
}

/** Add form, then notes newest first; a note written when marking a Recommendation done names it. */
export function CareNotes({ plantId, notes }: { plantId: string; notes: DatedCareNote[] }) {
  return (
    <div className="flex flex-col gap-4">
      <CareNoteForm plantId={plantId} />
      {notes.length > 0 && (
        <ul className="flex flex-col divide-y divide-zinc-100">
          {notes.map((note) => (
            <li key={note.id} className="flex flex-col gap-1 py-2">
              <span className="text-sm text-zinc-500">
                <time dateTime={note.on}>{formatDay(note.on)}</time>
                {note.recommendationTitle && <> · Done: {note.recommendationTitle}</>}
              </span>
              <p className="whitespace-pre-line">{note.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
