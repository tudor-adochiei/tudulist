export type Mood = "idle" | "thinking" | "happy";

const MOUTHS = { idle: "M42 47q8 7 16 0", thinking: "M46 50h8", happy: "M40 46q10 13 20 0z" };

/** A stand-in with the size and the moods of the 3D character that takes its place. */
export function Tudor({ mood, className }: { mood: Mood; className: string }) {
  return (
    <svg aria-hidden data-mood={mood} viewBox="0 0 100 100" className={className}>
      <ellipse cx="50" cy="94" rx="27" ry="3.5" className="fill-ink/15" />
      <rect x="22" y="12" width="56" height="82" rx="26" className="fill-brand" />
      <path d={MOUTHS[mood]} className="fill-white/20 stroke-white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="40" cy="36" r="3.5" className="fill-white" />
      <circle cx="60" cy="36" r="3.5" className="fill-white" />
    </svg>
  );
}
