import { useSyncExternalStore } from "react";

export const VIEWS = ["List", "Calendar", "Matrix", "Focus"] as const;
export type View = (typeof VIEWS)[number];

export function addressOf(view: View): string {
  return `#${view.toLowerCase()}`;
}

function subscribe(onChange: () => void) {
  addEventListener("hashchange", onChange);
  return () => removeEventListener("hashchange", onChange);
}

/** The open screen is part of the address, so the Back button and a reload work. Any other address is the list. */
export function useView(): View {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return VIEWS.find((view) => addressOf(view) === hash) ?? "List";
}
