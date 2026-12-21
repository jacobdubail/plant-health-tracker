import type { ReactNode } from "react";

/** A pulsing placeholder block. Size and shape come from `className`. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-md bg-surface-muted motion-reduce:animate-none ${className}`} />;
}

/** Placeholder lines for a list or paragraph; the last line is shorter. */
export function SkeletonLines({ lines = 3 }: { lines?: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-2">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`h-4 ${i === lines - 1 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  );
}

/** Announces loading once for a whole skeleton region; the blocks inside are aria-hidden. */
export function Loading({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div role="status" aria-busy className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/**
 * A Section-shaped placeholder: heading bar plus lines, or `children` in place of the lines.
 * `journal` matches a numbered Section: unboxed with a hairline heading on desktop.
 */
export function SectionSkeleton({ lines = 3, journal = false, children }: { lines?: number; journal?: boolean; children?: ReactNode }) {
  return (
    <div
      aria-hidden
      className={`flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-6 ${journal ? "lg:gap-5 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0" : ""}`}
    >
      <Skeleton className={`h-6 w-32 ${journal ? "lg:h-3 lg:w-28" : ""}`} />
      {children ?? <SkeletonLines lines={lines} />}
    </div>
  );
}

/** Rows of thumbnail, name and action, as on the Today and Watered-all-due lists. */
export function RowsSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <Loading label={label} className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="size-12 rounded-xl" />
          <Skeleton className="h-5 flex-1" />
          <Skeleton className="size-5" />
        </div>
      ))}
    </Loading>
  );
}

/** A large photo with a title and text below, as on Check-in and comparison pages. */
export function PhotoPageSkeleton({ label }: { label: string }) {
  return (
    <Loading label={label} className="flex flex-col gap-4">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="aspect-square w-full rounded-2xl" />
      <Skeleton className="h-6 w-40" />
      <SkeletonLines lines={3} />
    </Loading>
  );
}

/** A heading and a few form fields. */
export function FormSkeleton({ label, fields = 3, heading = true }: { label: string; fields?: number; heading?: boolean }) {
  return (
    <Loading label={label} className="flex flex-col gap-5">
      {heading && <Skeleton className="h-8 w-48" />}
      {Array.from({ length: fields }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      ))}
      <Skeleton className="h-12 w-full rounded-full" />
    </Loading>
  );
}
