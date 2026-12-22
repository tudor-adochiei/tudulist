import happy from "../assets/tudor/happy.webp";
import happyStill from "../assets/tudor/happy-still.webp";
import hello from "../assets/tudor/hello.webp";
import helloStill from "../assets/tudor/hello-still.webp";
import thinking from "../assets/tudor/thinking.webp";
import thinkingStill from "../assets/tudor/thinking-still.webp";

export type Mood = "hello" | "thinking" | "happy";

/** He thinks for as long as it takes. The other two play once and end with him standing still. */
const PICTURES: Record<Mood, { moving: string; still: string }> = {
  hello: { moving: hello, still: helloStill },
  thinking: { moving: thinking, still: thinkingStill },
  happy: { moving: happy, still: happyStill },
};

/** Tudor Vladimirescu as a clay figure. He does not move when the computer asks for less motion. */
export function Tudor({ mood, className }: { mood: Mood; className: string }) {
  const { moving, still } = PICTURES[mood];
  return (
    <picture className="contents">
      <source media="(prefers-reduced-motion: reduce)" srcSet={still} />
      <img src={moving} alt="" loading="lazy" className={`max-w-none ${className}`} />
    </picture>
  );
}
