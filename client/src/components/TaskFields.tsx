import { CalendarDays, ChevronDown, Flag, Hash, Repeat, Shapes, type LucideIcon } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import {
  CATEGORIES,
  NOTES_MAX_LENGTH,
  PRIORITIES,
  RECURRENCES,
  TITLE_MAX_LENGTH,
  type Category,
  type Priority,
  type Recurrence,
  type TaskFields as Fields,
} from "../../../shared/types.ts";
import { formatDeadline } from "../lib/dates.ts";
import { parseTags, tagsProblem } from "../lib/tags.ts";

const COUNT_FROM = TITLE_MAX_LENGTH - 20;
// Each choice says what it means by itself, because the control has no visible label.
const RECURRENCE_LABELS: Record<Recurrence, string> = { none: "No repeat", daily: "Daily", weekly: "Weekly" };
const PRIORITY_LABELS: Record<Priority, string> = { none: "No priority", low: "Low", medium: "Medium", high: "High" };

const CHOSEN = "border-accent-soft bg-accent-soft text-ink";
const SELECT = "chip field-sizing-content items-center pr-8";

interface TaskFieldsProps {
  initial: Fields;
  labels: Record<keyof Fields, string>;
  submitLabel: string;
  /** Shown before the title of a task that exists already. */
  tickBox?: ReactNode;
  onSubmit: (fields: Fields) => void;
  onCancel: () => void;
}

function titleProblem(title: string): string | null {
  if (title === "") return "Write what you have to do.";
  if (title.length > TITLE_MAX_LENGTH) return `Keep it under ${TITLE_MAX_LENGTH + 1} characters.`;
  return null;
}

export function TaskFields({ initial, labels, submitLabel, tickBox, onSubmit, onCancel }: TaskFieldsProps) {
  const id = useId();
  const [fields, setFields] = useState(initial);
  const [tagText, setTagText] = useState(initial.tags.join(", "));
  const [submitted, setSubmitted] = useState(false);
  const title = fields.title.trim();
  const tags = parseTags(tagText);
  const problem = submitted ? (titleProblem(title) ?? tagsProblem(tags)) : null;

  function submit() {
    setSubmitted(true);
    if (!titleProblem(title) && !tagsProblem(tags)) onSubmit({ ...fields, title, tags, notes: fields.notes.trim() });
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex items-center">
        {tickBox}
        <label htmlFor={`${id}-title`} className="sr-only">
          {labels.title}
        </label>
        <input
          id={`${id}-title`}
          value={fields.title}
          autoFocus
          autoComplete="off"
          placeholder="What do you have to do?"
          aria-invalid={problem !== null}
          aria-describedby={problem ? `${id}-problem` : undefined}
          onChange={(event) => setFields({ ...fields, title: event.target.value })}
          className="h-9 w-full min-w-0 bg-transparent text-lg font-medium outline-none placeholder:font-normal placeholder:text-ink-soft"
        />
        {title.length >= COUNT_FROM && (
          <span className={`pl-3 text-sm tabular-nums ${title.length > TITLE_MAX_LENGTH ? "text-danger" : "text-ink-soft"}`}>
            {title.length}/{TITLE_MAX_LENGTH}
          </span>
        )}
      </div>
      {problem && (
        <p id={`${id}-problem`} role="alert" className="pb-1 text-sm font-medium text-danger">
          {problem}
        </p>
      )}
      <label htmlFor={`${id}-notes`} className="sr-only">
        {labels.notes}
      </label>
      <textarea
        id={`${id}-notes`}
        rows={1}
        value={fields.notes}
        maxLength={NOTES_MAX_LENGTH}
        placeholder="Notes"
        onChange={(event) => setFields({ ...fields, notes: event.target.value })}
        className="block field-sizing-content max-h-60 min-h-9 w-full resize-none bg-transparent py-1.5 text-base outline-none placeholder:text-ink-soft md:text-[0.9375rem]"
      />

      <div className="mt-3 flex flex-wrap gap-2">
        <Chip icon={CalendarDays} htmlFor={`${id}-deadline`} label={labels.deadline}>
          <DateInput id={`${id}-deadline`} date={fields.deadline} onDate={(deadline) => setFields({ ...fields, deadline })} />
        </Chip>
        <Chip icon={Shapes} htmlFor={`${id}-category`} label={labels.category} opens>
          <select
            id={`${id}-category`}
            value={fields.category}
            onChange={(event) => setFields({ ...fields, category: event.target.value as Category })}
            className={`${SELECT} ${CHOSEN}`}
          >
            {CATEGORIES.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </Chip>
        <Chip icon={Flag} htmlFor={`${id}-priority`} label={labels.priority} opens>
          <select
            id={`${id}-priority`}
            value={fields.priority}
            onChange={(event) => setFields({ ...fields, priority: event.target.value as Priority })}
            className={`${SELECT} ${fields.priority === "none" ? "" : CHOSEN}`}
          >
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
        </Chip>
        <Chip icon={Repeat} htmlFor={`${id}-recurrence`} label={labels.recurrence} opens>
          <select
            id={`${id}-recurrence`}
            value={fields.recurrence}
            onChange={(event) => setFields({ ...fields, recurrence: event.target.value as Recurrence })}
            className={`${SELECT} ${fields.recurrence === "none" ? "" : CHOSEN}`}
          >
            {RECURRENCES.map((recurrence) => (
              <option key={recurrence} value={recurrence}>
                {RECURRENCE_LABELS[recurrence]}
              </option>
            ))}
          </select>
        </Chip>
        <Chip icon={Hash} htmlFor={`${id}-tags`} label={labels.tags}>
          <input
            id={`${id}-tags`}
            value={tagText}
            placeholder="Tags: school, exam"
            autoComplete="off"
            onChange={(event) => setTagText(event.target.value)}
            className={`chip field-sizing-content min-w-46 md:min-w-43 ${tags.length > 0 ? CHOSEN : ""}`}
          />
        </Chip>
        <div className="ml-auto flex gap-1 max-sm:mt-2">
          <button type="button" onClick={onCancel} className="button-quiet">
            Cancel
          </button>
          <button type="submit" className="button-primary">
            {submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

interface ChipProps {
  icon: LucideIcon;
  htmlFor: string;
  label: string;
  /** The control opens a menu. */
  opens?: boolean;
  children: ReactNode;
}

function Chip({ icon: Icon, htmlFor, label, opens = false, children }: ChipProps) {
  return (
    <div className="relative flex max-w-full items-center">
      <label htmlFor={htmlFor} className="sr-only">
        {label}
      </label>
      {children}
      <Icon aria-hidden className="pointer-events-none absolute left-3 size-4 text-ink-soft" />
      {opens && <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 size-4 text-ink-soft" />}
    </div>
  );
}

interface DateInputProps {
  id: string;
  date: string | null;
  onDate: (date: string | null) => void;
}

/** Says the date the way the list does. The browser's own field shows only while it is in use. */
function DateInput({ id, date, onDate }: DateInputProps) {
  return (
    <div className="grid min-w-39 items-center md:min-w-35">
      <input
        id={id}
        type="date"
        max="9999-12-31"
        value={date ?? ""}
        onClick={(event) => event.currentTarget.showPicker()}
        onChange={(event) => onDate(event.target.value || null)}
        className={`peer chip col-start-1 row-start-1 w-0 min-w-full not-focus:text-transparent [&::-webkit-calendar-picker-indicator]:hidden ${date ? CHOSEN : ""}`}
      />
      <span
        aria-hidden
        className={`pointer-events-none col-start-1 row-start-1 pr-3.5 pl-9 text-base whitespace-nowrap peer-focus:invisible md:text-sm ${date ? "" : "text-ink-soft"}`}
      >
        {date ? formatDeadline(date) : "No deadline"}
      </span>
    </div>
  );
}
