import { Check, CircleUser, LogOut, User, UserPlus, Users } from "lucide-react";
import type { ReactNode } from "react";
import type { Session, Share } from "../../../shared/types.ts";
import { Name } from "./Name.tsx";

export const MENU_ID = "menu";

/** On a phone, choosing something also closes the menu. */
const CLOSES_MENU = { type: "button", popoverTarget: MENU_ID, popoverTargetAction: "hide" } as const;

interface MenuProps {
  session: Session;
  received: Share[];
  ownerId: string;
  onOpenList: (ownerId: string) => void;
  onShare: () => void;
  onSignedOut: () => void;
  children: ReactNode;
}

/** Opens from the top bar on a phone; always there in the frame on a larger screen. */
export function Menu({ session, received, ownerId, onOpenList, onShare, onSignedOut, children }: MenuProps) {
  const lists = [
    { ownerId: session.user.id, name: "My list", Icon: User },
    ...received.map(({ owner }) => ({ ownerId: owner.id, name: `${owner.email}'s list`, Icon: Users })),
  ];

  return (
    <aside
      id={MENU_ID}
      popover="auto"
      aria-label="Menu"
      className="flex-col text-white transition-discrete duration-150 [--focus:white] max-md:inset-auto max-md:top-15 max-md:right-3 max-md:max-h-[calc(100dvh-4.5rem)] max-md:w-72 max-md:origin-top-right max-md:scale-95 max-md:rounded-[1.25rem] max-md:border max-md:border-white/15 max-md:bg-frame max-md:p-2 max-md:opacity-0 max-md:shadow-raised max-md:transition-[opacity,scale,display,overlay] max-md:open:flex max-md:open:scale-100 max-md:open:opacity-100 max-md:starting:open:scale-95 max-md:starting:open:opacity-0 md:static md:flex md:h-auto md:w-auto md:flex-1 md:overflow-visible md:bg-transparent"
    >
      {received.length > 0 && (
        <div role="group" aria-label="Lists" className="border-white/15 max-md:mb-2 max-md:border-b max-md:pb-2 md:mt-3 md:border-t md:pt-3">
          {lists.map(({ Icon, ...list }) => {
            const open = list.ownerId === ownerId;
            const Mark = open ? Check : Icon;
            return (
              <button
                key={list.ownerId}
                {...CLOSES_MENU}
                aria-current={open}
                onClick={() => onOpenList(list.ownerId)}
                className="menu-item h-auto min-h-11 py-2 aria-[current=true]:bg-transparent md:min-h-9"
              >
                <Mark aria-hidden className="size-4.5" />
                <Name text={list.name} />
              </button>
            );
          })}
        </div>
      )}
      {/* The key clears what the last import said when another list is opened. */}
      <div key={ownerId} className="md:mt-auto md:pt-6">
        {ownerId === session.user.id && (
          <button {...CLOSES_MENU} onClick={onShare} className="menu-item">
            <UserPlus aria-hidden className="size-4.5" />
            Share
          </button>
        )}
        {children}
      </div>
      <div className="mt-2 border-t border-white/15 pt-2 md:mt-3 md:pt-3">
        <p className="flex items-center gap-3 px-3 py-2 text-sm text-frame-soft">
          <CircleUser aria-hidden className="size-4.5" />
          <Name text={session.user.email} />
        </p>
        <button type="button" onClick={onSignedOut} className="menu-item">
          <LogOut aria-hidden className="size-4.5" />
          Log out
        </button>
      </div>
    </aside>
  );
}
