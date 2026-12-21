import { useId, useState } from "react";
import {
  CATEGORIES,
  NOTES_MAX_LENGTH,
  PRIORITIES,
  RECURRENCES,
  TAG_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  type Category,
  type Priority,
  type Recurrence,
  type TaskFields as Fields,
} from "../../../shared/types.ts";

const COUNT_FROM = TITLE_MAX_LENGTH - 20;
const RECURRENCE_LABELS: Record<Recurrence, string> = { none: "Never", daily: "Daily", weekly: "Weekly" };
const PRIORITY_LABELS: Record<Priority, string> = { none: "None", low: "Low", medium: "Medium", high: "High" };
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

function parseTags(text: string): string[] {
  return [...new Set(text.split(",").map((tag) => tag.trim()).filter((tag) => tag !== ""))];
}

function tagsProblem(tags: string[]): string | null {
  const long = tags.find((tag) => tag.length > TAG_MAX_LENGTH);
  return long ? `The tag "${long}" is longer than ${TAG_MAX_LENGTH} characters.` : null;
}

export function TaskFields({ initial, labels, submitLabel, autoFocus, onSubmit, onCancel }: TaskFieldsProps) {
  const id = useId();
  const [fields, setFields] = useState(initial);
  const [tagText, setTagText] = useState(initial.tags.join(", "));
  const [submitted, setSubmitted] = useState(false);
  const title = fields.title.trim();
  const tags = parseTags(tagText);
  const problem = submitted ? (titleProblem(title) ?? tagsProblem(tags)) : null;

  function submit() {
    setSubmitted(true);
    if (!titleProblem(title) && !tagsProblem(tags)) onSubmit({ ...fields, title, tags });
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4"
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
          max="9999-12-31"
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
      <div className="min-w-0">
        <label htmlFor={`${id}-priority`} className={LABEL}>
          {labels.priority}
        </label>
        <select
          id={`${id}-priority`}
          value={fields.priority}
          onChange={(event) => setFields({ ...fields, priority: event.target.value as Priority })}
          className={INPUT}
        >
          {PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {PRIORITY_LABELS[priority]}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-0">
        <label htmlFor={`${id}-tags`} className={LABEL}>
          {labels.tags}
        </label>
        <input
          id={`${id}-tags`}
          value={tagText}
          placeholder="school, exam"
          autoComplete="off"
          onChange={(event) => setTagText(event.target.value)}
          className={INPUT}
        />
      </div>
      <div className="min-w-0 sm:col-span-2">
        <label htmlFor={`${id}-notes`} className={LABEL}>
          {labels.notes}
        </label>
        <textarea
          id={`${id}-notes`}
          rows={1}
          value={fields.notes}
          maxLength={NOTES_MAX_LENGTH}
          onChange={(event) => setFields({ ...fields, notes: event.target.value })}
          className={`${INPUT} py-2`}
        />
      </div>
      <div className="col-span-full flex items-end justify-end gap-2 sm:col-span-1">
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
