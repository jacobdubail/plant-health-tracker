import type { PlantSummary } from "@/contracts/plants";

/** The latest Check-in photo, or a blank tile. Size and shape come from `className`. */
export function PlantThumb({ plant, className }: { plant: Pick<PlantSummary, "photoUrl">; className: string }) {
  return plant.photoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element -- short-lived signed link to a private photo
    <img src={plant.photoUrl} alt="" className={`object-cover ${className}`} />
  ) : (
    <div className={`bg-surface-muted ${className}`} />
  );
}
