import type { HealthStatus } from "@/contracts/health";

const STATUS_STYLES: Record<HealthStatus, { label: string; className: string }> = {
  thriving: { label: "Thriving", className: "bg-leaf/15 text-leaf" },
  ok: { label: "OK", className: "bg-leaf/10 text-leaf" },
  struggling: { label: "Struggling", className: "bg-warn/15 text-warn" },
  critical: { label: "Critical", className: "bg-danger/15 text-danger" },
};

export const healthStatusLabel = (status: HealthStatus) => STATUS_STYLES[status].label;

/** Text color for a status set as a word rather than a badge (Field Journal layout). */
export const HEALTH_STATUS_TEXT: Record<HealthStatus, string> = {
  thriving: "text-leaf",
  ok: "text-leaf",
  struggling: "text-warn",
  critical: "text-danger",
};

/** The status as a phrase: "Thriving", "Doing OK", "Struggling", "Critical". */
export const healthStatusPhrase = (status: HealthStatus) => (status === "ok" ? "Doing OK" : STATUS_STYLES[status].label);

export function HealthStatusBadge({ status }: { status: HealthStatus }) {
  const { label, className } = STATUS_STYLES[status];
  return <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${className}`}>{label}</span>;
}
