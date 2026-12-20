import type { OpenRecommendationRecord } from "@/server/care/care-service";
import { RecommendationActions } from "./recommendation-actions";

/** Open Recommendations, oldest first, each with Done and Dismiss. */
export function OpenRecommendations({ plantId, recommendations }: { plantId: string; recommendations: OpenRecommendationRecord[] }) {
  if (recommendations.length === 0) return <p className="text-zinc-600">No open Recommendations.</p>;
  return (
    <ul className="flex flex-col divide-y divide-zinc-100">
      {recommendations.map((r) => (
        <li key={r.id} className="flex flex-col gap-2 py-3">
          <div>
            <p className="font-medium">{r.title}</p>
            <p className="text-sm text-zinc-600">{r.detail}</p>
          </div>
          <RecommendationActions plantId={plantId} recommendationId={r.id} title={r.title} />
        </li>
      ))}
    </ul>
  );
}
