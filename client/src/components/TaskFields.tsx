import { useId, useState } from "react";
import {
  CATEGORIES,
  RECURRENCES,
  TITLE_MAX_LENGTH,
  type Category,
  type Recurrence,
  type TaskFields as Fields,
} from "../../../shared/types.ts";

const COUNT_FROM = TITLE_MAX_LENGTH - 20;
const RECURRENCE_LABELS: Record<Recurrence, string> = { none: "Never", daily: "Daily", weekly: "Weekly" };
const LABEL = "mb-1 block text-xs text-ink-soft";
const INPUT = "h-10 w-full min-w-0 rounded border border-line bg-sheet px-2 text-base";

interface TaskFieldsProps {
  initial: Fields;
  labels: Record<keyof Fields, string>;
  submitLabel: string;
  autoFocus: boolean;
  onSubmit: (fields: Fields) => void;
  onCancel?: () => void;
}

function titleProblem(title: string): string | null {
  if (title === "") return "Write what you have to do.";
  if (title.length > TITLE_MAX_LENGTH) return `Keep it under ${TITLE_MAX_LENGTH + 1} characters.`;
  return null;
}

export function TaskFields({ initial, labels, submitLabel, autoFocus, onSubmit, onCancel }: TaskFieldsProps) {
  const id = useId();
  const [fields, setFields] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const title = fields.title.trim();
  const problem = submitted ? titleProblem(title) : null;

  function submit() {
    setSubmitted(true);
    if (!titleProblem(title)) onSubmit({ ...fields, title });
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-[1fr_1fr_1fr_auto]"
    >
      <div className="col-span-full">
        <div className="flex justify-between">
          <label htmlFor={`${id}-title`} className={LABEL}>
            {labels.title}
          </label>
          {title.length >= COUNT_FROM && (
            <span className={`text-xs ${title.length > TITLE_MAX_LENGTH ? "text-teacher" : "text-ink-soft"}`}>
              {title.length}/{TITLE_MAX_LENGTH}
            </span>
          )}
        </div>
        <input
          id={`${id}-title`}
          value={fields.title}
          autoFocus={autoFocus}
          autoComplete="off"
          aria-invalid={problem !== null}
          aria-describedby={problem ? `${id}-problem` : undefined}
          onChange={(event) => setFields({ ...fields, title: event.target.value })}
          className={INPUT}
        />
        {problem && (
          <p id={`${id}-problem`} role="alert" className="mt-1 text-sm text-teacher">
            {problem}
          </p>
        )}
      </div>
      <div className="min-w-0">
        <label htmlFor={`${id}-deadline`} className={LABEL}>
          {labels.deadline}
        </label>
        <input
          id={`${id}-deadline`}
          type="date"
          value={fields.deadline ?? ""}
          onChange={(event) => setFields({ ...fields, deadline: event.target.value || null })}
          className={INPUT}
        />
      </div>
      <div className="min-w-0">
        <label htmlFor={`${id}-category`} className={LABEL}>
          {labels.category}
        </label>
        <select
          id={`${id}-category`}
          value={fields.category}
          onChange={(event) => setFields({ ...fields, category: event.target.value as Category })}
          className={INPUT}
        >
          {CATEGORIES.map((category) => (
            <option key={category}>{category}</option>
          ))}
        </select>
      </div>
      <div className="min-w-0">
        <label htmlFor={`${id}-recurrence`} className={LABEL}>
          {labels.recurrence}
        </label>
        <select
          id={`${id}-recurrence`}
          value={fields.recurrence}
          onChange={(event) => setFields({ ...fields, recurrence: event.target.value as Recurrence })}
          className={INPUT}
        >
          {RECURRENCES.map((recurrence) => (
            <option key={recurrence} value={recurrence}>
              {RECURRENCE_LABELS[recurrence]}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-end justify-end gap-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className="h-10 rounded px-2 text-sm text-ink-soft hover:text-pen">
            Cancel
          </button>
        )}
        <button type="submit" className="h-10 rounded bg-pen px-4 text-sm font-semibold text-sheet hover:bg-ink">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
