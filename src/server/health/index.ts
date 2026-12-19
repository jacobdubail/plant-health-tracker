import "server-only";
import { createClaudeHealthAssessor } from "./claude-assessor";
import type { HealthAssessor } from "./health-assessor";

let assessor: HealthAssessor | undefined;

/** Claude via AI Gateway. The model id is configuration (AI_GATEWAY_MODEL); auth is the deployment's OIDC token. */
export function healthAssessor(): HealthAssessor {
  const model = process.env.AI_GATEWAY_MODEL;
  if (!model) throw new Error("AI_GATEWAY_MODEL is not set");
  assessor ??= createClaudeHealthAssessor({ model });
  return assessor;
}
