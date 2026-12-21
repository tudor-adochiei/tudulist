import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { PERMISSIONS, type Permission, type Share } from "../../../shared/types.ts";
import { ApiRequestError, createShare, deleteShare, fetchShares } from "../lib/api.ts";

const PERMISSION_LABELS: Record<Permission, string> = {
  read: "Can only read",
  edit: "Can edit",
};

const FIELD =
  "mt-1 min-h-11 w-full rounded-lg border border-ink-soft bg-sheet px-3 text-base text-ink";

export function ShareDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shares, setShares] = useState<Share[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    fetchShares().then(
      ({ granted }) => setShares(granted),
      (failure: unknown) => setError(describe(failure)),
    );
  }, []);

  async function send(change: () => Promise<void>) {
    setError(null);
    setSending(true);
    try {
      await change();
    } catch (failure) {
      setError(describe(failure));
    } finally {
      setSending(false);
    }
  }

  const add = (email: string, permission: Permission) =>
    send(async () => {
      const share = await createShare(email, permission);
      setShares((current) => [...without(current, share.id), share]);
    });

  const stop = (id: string) =>
    send(async () => {
      await deleteShare(id);
      setShares((current) => without(current, id));
    });

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="share-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-sheet p-5 text-ink shadow-xl backdrop:bg-ink/40"
    >
      <form method="dialog" className="flex items-center justify-between gap-3">
        <h2 id="share-title" className="font-hand text-2xl font-bold">
          Share your list
        </h2>
        <button className="min-h-10 rounded-md px-3 text-sm font-medium text-pen hover:bg-pen-soft">
          Close
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-3 rounded-md bg-pen-soft px-3 py-2 text-sm font-medium text-ink">
          {error}
        </p>
      )}
      {!shares && !error && (
        <p role="status" className="mt-3 text-ink-soft">
          Loading...
        </p>
      )}
      {shares && (
        <>
          <ShareList shares={shares} disabled={sending} onStop={stop} />
          <ShareForm disabled={sending} onAdd={add} />
        </>
      )}
    </dialog>
  );
}

interface ShareListProps {
  shares: Share[];
  disabled: boolean;
  onStop: (id: string) => void;
}

function ShareList({ shares, disabled, onStop }: ShareListProps) {
  if (shares.length === 0) {
    return <p className="mt-3 text-ink-soft">Only you can see this list.</p>;
  }
  return (
    <ul className="mt-3 divide-y divide-line border-y border-line">
      {shares.map(({ id, guest, permission }) => (
        <li key={id} className="flex items-center justify-between gap-3 py-2">
          <div className="min-w-0">
            <p className="break-words font-medium">{guest.email}</p>
            <p className="text-sm text-ink-soft">{PERMISSION_LABELS[permission]}</p>
          </div>
          <button
            type="button"
            disabled={disabled}
            aria-label={`Stop sharing with ${guest.email}`}
            onClick={() => onStop(id)}
            className="min-h-10 shrink-0 rounded-md px-3 text-sm font-medium text-teacher hover:bg-teacher-soft disabled:opacity-60"
          >
            Stop sharing
          </button>
        </li>
      ))}
    </ul>
  );
}

interface ShareFormProps {
  disabled: boolean;
  onAdd: (email: string, permission: Permission) => void;
}

function ShareForm({ disabled, onAdd }: ShareFormProps) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<Permission>("read");

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    onAdd(email.trim(), permission);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-4">
      <label className="block text-sm font-medium">
        Email of the other person
        <input
          type="email"
          autoComplete="off"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={FIELD}
        />
      </label>
      <div>
        <label htmlFor="share-permission" className="block text-sm font-medium">
          Permission
        </label>
        <select
          id="share-permission"
          value={permission}
          onChange={(event) => setPermission(event.target.value as Permission)}
          className={FIELD}
        >
          {PERMISSIONS.map((option) => (
            <option key={option} value={option}>
              {PERMISSION_LABELS[option]}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={disabled}
        className="min-h-11 w-full rounded-lg bg-pen px-4 font-semibold text-sheet hover:bg-ink disabled:cursor-wait disabled:opacity-60"
      >
        Share list
      </button>
    </form>
  );
}

function without(shares: Share[] | null, id: string): Share[] {
  return (shares ?? []).filter((share) => share.id !== id);
}

function describe(failure: unknown): string {
  return failure instanceof ApiRequestError
    ? failure.message
    : "Could not reach the server. Check your connection and try again.";
}
