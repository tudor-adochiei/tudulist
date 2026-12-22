import { CloudOff, Menu as MenuIcon } from "lucide-react";
import { Activity, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Session, Share, Task } from "../../../shared/types.ts";
import { useTasks } from "../hooks/useTasks.ts";
import { addressOf, useView } from "../hooks/useView.ts";
import { fetchShares } from "../lib/api.ts";
import { outcomeOf } from "../lib/sync.ts";
import { CalendarView } from "./CalendarView.tsx";
import { FocusTimer } from "./FocusTimer.tsx";
import { ListView } from "./ListView.tsx";
import { Logo } from "./Logo.tsx";
import { MatrixView } from "./MatrixView.tsx";
import { Menu, MENU_ID } from "./Menu.tsx";
import { Navigation } from "./Navigation.tsx";
import { ShareDialog } from "./ShareDialog.tsx";
import { TransferMenu } from "./TransferMenu.tsx";
import { TudorBot } from "./TudorBot.tsx";
import { UndoToast } from "./UndoToast.tsx";

interface WorkspaceProps {
  session: Session;
  onSignedOut: () => void;
}

export function Workspace({ session, onSignedOut }: WorkspaceProps) {
  const [received, setReceived] = useState<Share[]>([]);
  const [openOwnerId, setOpenOwnerId] = useState(session.user.id);
  const [sharing, setSharing] = useState(false);
  const [tudorOpen, setTudorOpen] = useState(false);
  const [deleted, setDeleted] = useState<Task | null>(null);
  const tudorButton = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const view = useView();

  const share = received.find(({ owner }) => owner.id === openOwnerId);
  const canEdit = share?.permission !== "read";
  const ownerId = share?.owner.id ?? session.user.id;
  const store = useTasks(session, ownerId, onSignedOut);

  // Asked again when the person comes back to the window: a list can be shared while the app is open.
  // useTasks asks for the tasks at the same moments and says when there is no answer.
  useEffect(() => {
    if (!store.online) return;
    let mounted = true;
    const loadShares = async () => {
      try {
        const shares = await fetchShares();
        if (mounted) setReceived(shares.received);
      } catch (failure) {
        if (outcomeOf(failure) === "signedOut" && mounted) onSignedOut();
      }
    };
    void loadShares();
    window.addEventListener("focus", loadShares);
    return () => {
      mounted = false;
      window.removeEventListener("focus", loadShares);
    };
  }, [store.online, onSignedOut]);

  // A screen opens at its top. On a phone the whole page scrolls, on a larger screen only the content.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    main.current?.scrollTo(0, 0);
  }, [view, ownerId]);

  function closeTudor() {
    setTudorOpen(false);
    tudorButton.current?.focus();
  }

  /** The button that was pressed goes away, so the focus moves to the content. */
  function focusContent() {
    main.current?.focus({ preventScroll: true });
  }

  function deleteTask(task: Task) {
    void store.remove(task.id);
    setDeleted(task);
    focusContent();
  }

  function undoDelete(task: Task) {
    void store.restore(task);
    setDeleted(null);
    focusContent();
  }

  return (
    <div
      className={`md:grid md:h-dvh md:grid-rows-1 md:grid-cols-[13.5rem_minmax(0,1fr)] lg:grid-cols-[15.5rem_minmax(0,1fr)] ${tudorOpen ? "xl:grid-cols-[15.5rem_minmax(0,1fr)_23.5rem]" : ""}`}
    >
      <button
        type="button"
        onClick={() => main.current?.focus()}
        className="sr-only rounded-xl bg-raised px-4 py-3 font-medium text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Skip to the content
      </button>

      <div className="contents md:flex md:flex-col md:overflow-y-auto md:p-3">
        <header className="flex h-14 items-center justify-between pr-2 pl-4 text-white [--focus:white] md:mb-3 md:h-12 md:px-3">
          <p className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
            <Logo className="size-7 fill-white stroke-frame" />
            tudulist
          </p>
          <button
            type="button"
            aria-label="Menu"
            popoverTarget={MENU_ID}
            className="grid size-11 place-items-center rounded-xl hover:bg-white/10 md:hidden"
          >
            <MenuIcon aria-hidden className="size-5.5" />
          </button>
        </header>
        <Navigation
          view={view}
          tudorOpen={tudorOpen}
          tudorButton={tudorButton}
          onTudor={() => setTudorOpen(!tudorOpen)}
        />
        <Menu
          session={session}
          received={received}
          ownerId={ownerId}
          onOpenList={setOpenOwnerId}
          onShare={() => setSharing(true)}
          onSignedOut={onSignedOut}
        >
          <TransferMenu tasks={store.tasks} canEdit={canEdit} onImport={store.add} />
        </Menu>
      </div>

      <main
        ref={main}
        tabIndex={-1}
        className="@container min-h-[calc(100dvh-3.5rem)] rounded-t-[1.25rem] bg-sheet px-4 pt-6 pb-32 outline-none sm:px-8 md:col-start-2 md:row-start-1 md:my-2.5 md:mr-2.5 md:flex md:min-h-0 md:flex-col md:overflow-y-auto md:rounded-[1.25rem] md:pt-9 md:pb-12"
      >
        {!store.online && (
          <p role="status" className="mx-auto mb-5 flex w-full max-w-3xl items-center gap-2.5 rounded-xl bg-fill px-3.5 py-2.5 text-sm">
            <CloudOff aria-hidden className="size-4.5" />
            Offline. {store.waiting} {store.waiting === 1 ? "change" : "changes"} waiting to be sent.
          </p>
        )}
        {store.error && (
          <div role="alert" className="mx-auto mb-5 flex w-full max-w-3xl items-center justify-between gap-3 rounded-xl bg-danger-soft py-1 pr-1 pl-3.5 text-sm font-medium text-danger">
            <span className="min-w-0 py-1.5 break-words">{store.error}</span>
            <button type="button" onClick={store.dismissError} className="h-10 shrink-0 rounded-lg px-3 font-semibold hover:underline">
              Dismiss
            </button>
          </div>
        )}
        <FocusTimer full={view === "Focus"} onOpen={() => location.assign(addressOf("Focus"))} />
        <Activity mode={view === "List" ? "visible" : "hidden"}>
          <ListView
            key={ownerId}
            title={share ? `${share.owner.email}'s list` : "My tasks"}
            store={store}
            canEdit={canEdit}
            onDelete={deleteTask}
          />
        </Activity>
        {view === "Calendar" && <CalendarView tasks={store.tasks} />}
        {view === "Matrix" && <MatrixView tasks={store.tasks} />}
      </main>

      <TudorBot open={tudorOpen} onClose={closeTudor} />
      <div
        role="status"
        className="z-50 max-md:fixed max-md:inset-x-3 max-md:bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.5rem)] md:col-start-2 md:row-start-1 md:mb-8 md:w-md md:self-end md:justify-self-center"
      >
        {deleted && (
          <UndoToast key={deleted.id} task={deleted} onUndo={() => undoDelete(deleted)} onClose={() => setDeleted(null)} />
        )}
      </div>
      {sharing && <ShareDialog onClose={() => setSharing(false)} />}
    </div>
  );
}
