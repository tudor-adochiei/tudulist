/** A ticked box, like a finished task. The class gives the box its fill and the tick its stroke. */
export function Logo({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={className} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <rect width="32" height="32" rx="9" stroke="none" />
      <path d="M9 16.5l5 5L23.5 11" fill="none" />
    </svg>
  );
}

/** The same box with two eyes: the tick is his smile. */
export function TudorFace({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={className} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <rect width="32" height="32" rx="9" stroke="none" />
      <path d="M10.5 11.5v1.5M20.5 11.5v1.5M10 20l4 3.5 9-6" fill="none" />
    </svg>
  );
}
