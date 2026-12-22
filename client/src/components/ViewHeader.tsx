import type { ReactNode } from "react";

interface ViewHeaderProps {
  title: string;
  note: string;
  children?: ReactNode;
}

/** The top of every screen: what it shows, and its own controls on the right. */
export function ViewHeader({ title, note, children }: ViewHeaderProps) {
  return (
    <header className="flex items-end justify-between gap-x-6 gap-y-3 max-sm:flex-wrap">
      <div className="min-w-0">
        <p className="text-sm text-ink-soft">{note}</p>
        <h1 className="mt-0.5 text-[1.75rem] leading-tight font-semibold tracking-tight wrap-anywhere sm:text-[2rem]">{title}</h1>
      </div>
      {children}
    </header>
  );
}
