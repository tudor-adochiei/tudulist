import face from "../assets/tudor/face.webp";

export function TudorFace({ className }: { className: string }) {
  return <img src={face} alt="" className={`shrink-0 rounded-full bg-frame-soft ${className}`} />;
}
