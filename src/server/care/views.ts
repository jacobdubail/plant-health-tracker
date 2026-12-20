import type { CareNoteView, CloseRecommendationResponse } from "@/contracts/care";
import type { CareNoteRecord, ClosedRecommendation } from "./care-service";

/** Domain records to wire shapes. */
export function careNoteView(note: CareNoteRecord): CareNoteView {
  return { ...note, createdAt: note.createdAt.toISOString() };
}

export function closedRecommendationView({ recommendation, careNote }: ClosedRecommendation): CloseRecommendationResponse {
  return {
    recommendation: { ...recommendation, closedAt: recommendation.closedAt.toISOString() },
    careNote: careNote && careNoteView(careNote),
  };
}
