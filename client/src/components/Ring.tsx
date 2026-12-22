/** In hundredths of the ring's size. */
const GAP = 0.9;

interface RingProps {
  /** How much of the circle is drawn, from 0 to 1. */
  share: number;
  /** In hundredths of the ring's size. */
  thickness: number;
  /** Cuts the circle into this many equal pieces. */
  pieces?: number;
  className: string;
}

export function Ring({ share, thickness, pieces, className }: RingProps) {
  const radius = 50 - thickness / 2;
  const circle = { cx: 50, cy: 50, r: radius };
  return (
    <svg aria-hidden viewBox="0 0 100 100" fill="none" strokeWidth={thickness} className={`-rotate-90 ${className}`}>
      <circle {...circle} className="stroke-line" />
      {share > 0 && (
        <circle
          {...circle}
          pathLength="1"
          strokeDasharray="1"
          strokeDashoffset={1 - share}
          strokeLinecap={pieces ? "butt" : "round"}
          className="stroke-accent transition-[stroke-dashoffset] duration-500"
        />
      )}
      {pieces && (
        <circle
          {...circle}
          strokeWidth={thickness + 1}
          strokeDasharray={`${GAP} ${(2 * Math.PI * radius) / pieces - GAP}`}
          strokeDashoffset={GAP / 2}
          className="stroke-sheet"
        />
      )}
    </svg>
  );
}
