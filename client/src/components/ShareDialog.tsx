import { ChevronDown, Lock, X } from "lucide-react";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { PERMISSIONS, type Permission, type Share } from "../../../shared/types.ts";
import { ApiRequestError, createShare, deleteShare, fetchShares } from "../lib/api.ts";
import { Name } from "./Name.tsx";

const PERMISSION_LABELS: Record<Permission, string> = {
  read: "Can only read",
  edit: "Can edit",
};

const LABEL = "block text-sm font-medium text-ink-soft";

/** A sheet at the bottom of a phone. On a larger screen its top stays in place while people are added. */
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

  /** Answers whether the change was made. */
  async function send(change: () => Promise<void>): Promise<boolean> {
    setError(null);
    setSending(true);
    try {
      await change();
      return true;
    } catch (failure) {
      setError(describe(failure));
      return false;
    } finally {
      setSending(false);
    }
  }

  const add = (email: string, permission: Permission) =>
    send(async () => {
      const share = await createShare(email, permission);
      setShares((current) => [share, ...without(current, share.id)]);
    });

  const stop = (id: string) =>
    send(async () => {
      await deleteShare(id);
      setShares((current) => without(current, id));
    });

  return (
    <dialog
      ref={dialog}
      closedby="any"
      onClose={onClose}
      aria-labelledby="share-title"
      className="mx-auto w-full max-w-md overscroll-contain rounded-[1.25rem] bg-raised px-6 pt-5 pb-6 text-ink shadow-raised transition-[translate,opacity] duration-300 ease-out backdrop:bg-black/40 backdrop:transition-opacity backdrop:duration-300 starting:open:translate-y-3 starting:open:opacity-0 starting:open:backdrop:opacity-0 max-md:mt-auto max-md:max-w-full max-md:rounded-b-none max-md:px-5 max-md:pt-3.5 max-md:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-md:starting:open:translate-y-full md:mt-[16dvh] md:max-h-[82dvh]"
    >
      <form method="dialog" className="flex items-center justify-between">
        <h2 id="share-title" className="text-xl font-semibold tracking-tight">
          Share your list
        </h2>
        <button aria-label="Close" className="button-icon -mr-4 md:-mr-3">
          <X aria-hidden className="size-5" />
        </button>
      </form>

      <ShareForm disabled={sending || !shares} error={error} onAdd={add} />
      {!shares && !error && (
        <p role="status" className="mt-6 text-sm text-ink-soft">
          Loading...
        </p>
      )}
      {shares && <ShareList shares={shares} disabled={sending} onStop={stop} />}
    </dialog>
  );
}

interface ShareFormProps {
  disabled: boolean;
  error: string | null;
  onAdd: (email: string, permission: Permission) => Promise<boolean>;
}

function ShareForm({ disabled, error, onAdd }: ShareFormProps) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<Permission>("read");

  async function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();
    if (await onAdd(email.trim(), permission)) setEmail("");
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      <label className={LABEL}>
        Email of the other person
        <input
          type="email"
          autoComplete="off"
          required
          aria-describedby="share-message"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="field mt-1.5 font-normal"
        />
      </label>
      <div id="share-message" className="mt-1.5 text-sm">
        {error ? (
          <p role="alert" className="font-medium text-danger">
            {error}
          </p>
        ) : (
          <p className="text-ink-soft">They need a tudulist account.</p>
        )}
      </div>
      <label htmlFor="share-permission" className={`${LABEL} mt-4`}>
        Permission
      </label>
      <div className="mt-1.5 flex gap-2">
        <div className="relative flex-1">
          <select
            id="share-permission"
            value={permission}
            onChange={(event) => setPermission(event.target.value as Permission)}
            className="field items-center pr-10"
          >
            {PERMISSIONS.map((option) => (
              <option key={option} value={option}>
                {PERMISSION_LABELS[option]}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-ink-soft" />
        </div>
        <button type="submit" disabled={disabled} className="button-primary h-12 px-5 transition">
          Share list
        </button>
      </div>
    </form>
  );
}

interface ShareListProps {
  shares: Share[];
  disabled: boolean;
  onStop: (id: string) => void;
}

function ShareList({ shares, disabled, onStop }: ShareListProps) {
  if (shares.length === 0) {
    return (
      <p className="mt-6 flex items-center gap-2.5 text-sm text-ink-soft">
        <Lock aria-hidden className="size-4.5" />
        Only you can see this list.
      </p>
    );
  }
  return (
    <ul className="-mx-5 mt-6 -mb-6 max-h-[40dvh] divide-y divide-line overflow-y-auto border-t border-line px-5 pb-3 md:-mx-6 md:px-6">
      {shares.map(({ id, guest, permission }) => (
        <li key={id} className="flex animate-enter items-center gap-3 py-3">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent uppercase"
          >
            {guest.email[0]}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium">
              <Name text={guest.email} />
            </p>
            <div className="flex items-center justify-between text-sm text-ink-soft">
              {PERMISSION_LABELS[permission]}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Stop sharing with ${guest.email}`}
                onClick={() => onStop(id)}
                className="-my-3 -mr-3 rounded-xl p-3 font-medium text-danger underline-offset-4 transition-opacity hover:underline disabled:opacity-60"
              >
                Stop sharing
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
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
