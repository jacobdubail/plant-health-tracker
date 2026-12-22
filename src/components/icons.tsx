/** A water drop; sized by `className`, colored by `currentColor`. */
export function DropIcon({ className = "size-3" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 12 16" fill="currentColor" className={className}>
      <path d="M6 0C6 0 0 6.6 0 10.2A6 6 0 0 0 12 10.2C12 6.6 6 0 6 0Z" />
    </svg>
  );
}

export function CheckIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 8.5 6.5 12 13 4.5" />
    </svg>
  );
}
