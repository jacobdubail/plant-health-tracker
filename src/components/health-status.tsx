import type { HealthStatus } from "@/contracts/health";

const STATUS_STYLES: Record<HealthStatus, { label: string; className: string }> = {
  thriving: { label: "Thriving", className: "bg-green-100 text-green-900" },
  ok: { label: "OK", className: "bg-lime-100 text-lime-900" },
  struggling: { label: "Struggling", className: "bg-amber-100 text-amber-900" },
  critical: { label: "Critical", className: "bg-red-100 text-red-900" },
};

export const healthStatusLabel = (status: HealthStatus) => STATUS_STYLES[status].label;

export function HealthStatusBadge({ status }: { status: HealthStatus }) {
  const { label, className } = STATUS_STYLES[status];
  return <span className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${className}`}>{label}</span>;
}
