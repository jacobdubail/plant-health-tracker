import type { HealthStatus } from "@/contracts/health";

const STATUS_STYLES: Record<HealthStatus, { label: string; className: string }> = {
  thriving: { label: "Thriving", className: "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200" },
  ok: { label: "OK", className: "bg-lime-100 text-lime-900 dark:bg-lime-950 dark:text-lime-200" },
  struggling: { label: "Struggling", className: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" },
  critical: { label: "Critical", className: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200" },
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
