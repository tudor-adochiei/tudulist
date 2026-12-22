import { useEffect, useId, useState } from "react";
import type { Session, Share } from "../../../shared/types.ts";
import { useTasks } from "../hooks/useTasks.ts";
import { ApiRequestError, fetchShares } from "../lib/api.ts";
import { CalendarView } from "./CalendarView.tsx";
import { FocusTimer } from "./FocusTimer.tsx";
import { MatrixView } from "./MatrixView.tsx";
import { ShareDialog } from "./ShareDialog.tsx";
import { TaskForm } from "./TaskForm.tsx";
import { TaskList } from "./TaskList.tsx";
import { Toolbar, type Filter, type Sort } from "./Toolbar.tsx";
import { TransferMenu } from "./TransferMenu.tsx";
import { TudorBot } from "./TudorBot.tsx";

interface WorkspaceProps {
  session: Session;
  onSignedOut: () => void;
}

const VIEWS = ["List", "Calendar", "Matrix"] as const;
type View = (typeof VIEWS)[number];

const MARGIN_LINE =
  "relative before:pointer-events-none before:absolute before:inset-y-0 before:left-12 before:w-0.5 before:bg-teacher/60";
const HEADER_BUTTON = "h-10 rounded border border-line bg-sheet px-3 text-sm hover:border-pen hover:text-pen";

export function Workspace({ session, onSignedOut }: WorkspaceProps) {
  const listId = useId();
  const [received, setReceived] = useState<Share[]>([]);
  const [sharesError, setSharesError] = useState<string | null>(null);
  const [openOwnerId, setOpenOwnerId] = useState(session.user.id);
  const [sharing, setSharing] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("position");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("List");

  const share = received.find(({ owner }) => owner.id === openOwnerId);
  const canEdit = share?.permission !== "read";
  const ownerId = share?.owner.id ?? session.user.id;
  const store = useTasks(session, ownerId, onSignedOut);
  const error = store.error ?? sharesError;
  const pending = store.tasks.filter((task) => task.status === "pending").length;

  useEffect(() => {
    if (!store.online) return;
    let mounted = true;
    fetchShares().then(
      (shares) => mounted && setReceived(shares.received),
      (problem: unknown) => {
        if (!mounted) return;
        if (problem instanceof ApiRequestError && problem.status === 401) onSignedOut();
        else setSharesError("The lists shared with you could not be loaded.");
      },
    );
    return () => {
      mounted = false;
    };
  }, [store.online, onSignedOut]);

  function dismissError() {
    store.dismissError();
    setSharesError(null);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-3 px-3 pt-4 pb-28">
      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <h1 className="mr-auto font-hand text-3xl font-bold text-pen">tudulist</h1>
          {!share && (
            <button type="button" onClick={() => setSharing(true)} className={HEADER_BUTTON}>
              Share
            </button>
          )}
          <button type="button" onClick={onSignedOut} className={HEADER_BUTTON}>
            Log out
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {received.length > 0 && (
            <>
              <label htmlFor={listId} className="sr-only">
                List
              </label>
              <select
                id={listId}
                value={ownerId}
                onChange={(event) => setOpenOwnerId(event.target.value)}
                className="h-10 min-w-40 flex-1 rounded border border-line bg-sheet px-2 text-sm sm:max-w-64"
              >
                <option value={session.user.id}>My list</option>
                {received.map(({ id, owner }) => (
                  <option key={id} value={owner.id}>
                    {owner.email}'s list
                  </option>
                ))}
              </select>
            </>
          )}
          <TransferMenu tasks={store.tasks} canEdit={canEdit} onImport={store.add} />
        </div>
      </header>

      {!store.online && (
        <p role="status" className="rounded border border-line bg-pen-soft px-3 py-2 text-sm">
          Offline. {store.waiting} {store.waiting === 1 ? "change" : "changes"} waiting to be sent.
        </p>
      )}
      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded border border-teacher bg-teacher-soft pl-3 text-sm text-teacher">
          <span className="min-w-0 break-words">{error}</span>
          <button type="button" onClick={dismissError} className="h-10 shrink-0 px-3 font-semibold">
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="View" className="flex rounded border border-line bg-sheet">
          {VIEWS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={view === name}
              onClick={() => setView(name)}
              className="h-10 px-3 text-sm text-ink-soft hover:text-pen aria-pressed:bg-pen-soft aria-pressed:font-semibold aria-pressed:text-pen"
            >
              {name}
            </button>
          ))}
        </div>
        <FocusTimer />
      </div>

      <main className={`border border-line bg-sheet shadow-sm ${view === "Calendar" ? "" : MARGIN_LINE}`}>
        {view === "Calendar" && <CalendarView tasks={store.tasks} />}
        {view === "Matrix" && <MatrixView tasks={store.tasks} />}
        {view === "List" && (
          <>
            {canEdit && (
              <div className="border-b border-line py-3 pr-3 pl-15">
                <TaskForm onAdd={(draft) => store.add([draft])} />
              </div>
            )}
            <div className="border-b border-line py-1 pr-3 pl-15">
              <Toolbar filter={filter} onFilter={setFilter} sort={sort} onSort={setSort} search={search} onSearch={setSearch} />
              <p className="flex gap-3 pb-1 text-sm text-ink-soft">
                <span>{pending} pending</span>
                <span>{store.tasks.length - pending} completed</span>
              </p>
            </div>
            <TaskList key={ownerId} store={store} canEdit={canEdit} filter={filter} sort={sort} search={search} />
          </>
        )}
      </main>

      {sharing && <ShareDialog onClose={() => setSharing(false)} />}
      <TudorBot />
    </div>
  );
}
