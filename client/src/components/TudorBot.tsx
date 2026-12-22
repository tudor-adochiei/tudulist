import { ArrowUp, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { QUESTION_MAX_LENGTH } from "../../../shared/types.ts";
import { askTudor } from "../lib/api.ts";
import { Tudor, type Mood } from "./Tudor.tsx";

const QUICK_QUESTION = "What do I have to do?";
/** Milliseconds he stays happy after an answer. */
const HAPPY_FOR = 2000;

interface Answer {
  text: string;
  failed: boolean;
}

interface Exchange {
  question: string;
  /** Null while Tudor is thinking. */
  answer: Answer | null;
}

function errorText(error: unknown): string {
  // fetch throws a TypeError when the server cannot be reached.
  if (error instanceof TypeError) return "Tudor can't be reached. Check your connection.";
  return error instanceof Error ? error.message : "Something went wrong.";
}

async function answerTo(question: string): Promise<Answer> {
  try {
    const { reply } = await askTudor(question);
    return { text: reply, failed: false };
  } catch (error) {
    return { text: errorText(error), failed: true };
  }
}

interface TudorBotProps {
  open: boolean;
  onClose: () => void;
}

/** Beside the page on a wide screen, over it on a smaller one. Closing it keeps the conversation. */
export function TudorBot({ open, onClose }: TudorBotProps) {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [mood, setMood] = useState<Mood>("idle");
  const [question, setQuestion] = useState("");
  const quickQuestion = useRef<HTMLButtonElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const started = exchanges.length > 0;
  const thinking = mood === "thinking";

  // Not the text field: on a phone that would open the keyboard over the panel.
  useEffect(() => {
    if (open) quickQuestion.current?.focus();
  }, [open]);

  // An answer starts with what to do first, so its question goes to the top of the conversation.
  useEffect(() => {
    conversation.current?.lastElementChild?.scrollIntoView();
  }, [open, exchanges]);

  useEffect(() => {
    if (mood !== "happy") return;
    const timeout = setTimeout(() => setMood("idle"), HAPPY_FOR);
    return () => clearTimeout(timeout);
  }, [mood]);

  async function ask(text: string) {
    if (thinking) return;
    setMood("thinking");
    setExchanges((previous) => [...previous, { question: text, answer: null }]);
    const answer = await answerTo(text);
    setExchanges((previous) => previous.with(-1, { question: text, answer }));
    setMood(answer.failed ? "idle" : "happy");
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || thinking) return;
    setQuestion("");
    void ask(text);
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape") onClose();
  }

  if (!open) return null;
  return (
    <section
      role="dialog"
      aria-label="Tudor"
      tabIndex={-1}
      onKeyDown={closeOnEscape}
      className="fixed inset-x-0 top-3 bottom-0 z-40 flex animate-enter flex-col overflow-clip rounded-t-[1.25rem] border-line bg-sheet outline-none max-md:shadow-[0_0_0_2rem_var(--color-frame)] md:inset-y-2.5 md:right-2.5 md:left-auto md:w-[23rem] md:rounded-[1.25rem] md:border md:shadow-raised xl:static xl:my-2.5 xl:mr-2.5 xl:min-h-0 xl:w-auto xl:border-0 xl:shadow-none"
    >
      {/* Tudor's stage. It has the whole panel until the first question. */}
      <div className={`relative flex min-h-0 shrink-0 basis-[min(11rem,22dvh)] flex-col items-center justify-end bg-accent-soft transition-[flex-grow] duration-500 ${started ? "" : "grow"}`}>
        <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between py-3 pr-3 pl-5">
          <h2 className="text-lg font-semibold tracking-tight">Tudor</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="button-icon hover:bg-sheet">
            <X aria-hidden className="size-5" />
          </button>
        </header>
        {!started && (
          <p className="relative max-w-68 rounded-2xl bg-sheet px-4 py-3 text-center text-[0.9375rem] leading-relaxed text-balance after:absolute after:-bottom-1.5 after:left-1/2 after:size-4 after:-translate-x-1/2 after:rotate-45 after:rounded-br-sm after:bg-sheet">
            Ask me what comes first. I only look at your own pending tasks.
          </p>
        )}
        <Tudor mood={mood} className={`size-[min(15rem,30dvh)] shrink-0 origin-bottom transition-transform duration-500 ${started ? "scale-70" : ""}`} />
      </div>

      <div ref={conversation} aria-live="polite" className={`min-h-0 basis-0 overflow-y-auto overscroll-contain transition-[flex-grow] duration-500 ${started ? "grow" : ""}`}>
        {/* The last one is as tall as the conversation, so that its question can always reach the top. */}
        {exchanges.map(({ question: asked, answer }, index) => (
          <div key={index} className="flex flex-col gap-4 px-4 pt-4 last:min-h-full last:pb-4">
            <p className="ml-10 self-end rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-[0.9375rem] wrap-anywhere text-white">{asked}</p>
            <Reply answer={answer} onAskAgain={() => void ask(asked)} />
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          ref={quickQuestion}
          type="button"
          aria-disabled={thinking}
          onClick={() => void ask(QUICK_QUESTION)}
          className="h-11 self-start rounded-full border border-edge px-4 text-sm font-medium text-accent transition-colors hover:border-accent hover:bg-accent-soft aria-disabled:opacity-60 md:h-9"
        >
          {QUICK_QUESTION}
        </button>
        <form onSubmit={submit} className="relative">
          <input
            type="text"
            aria-label="Question for Tudor"
            placeholder="Or ask something else"
            autoComplete="off"
            maxLength={QUESTION_MAX_LENGTH}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            className="field pr-13 placeholder:text-ink-soft md:text-[0.9375rem]"
          />
          <button
            type="submit"
            aria-label="Send"
            aria-disabled={thinking || question.trim() === ""}
            className="absolute top-1.5 right-1.5 grid size-9 place-items-center rounded-[0.625rem] bg-brand text-white transition-colors before:absolute before:-inset-1.5 hover:bg-brand-strong aria-disabled:bg-fill aria-disabled:text-ink-soft"
          >
            <ArrowUp aria-hidden className="size-5" />
          </button>
        </form>
      </div>
    </section>
  );
}

interface ReplyProps {
  answer: Answer | null;
  onAskAgain: () => void;
}

function Reply({ answer, onAskAgain }: ReplyProps) {
  if (answer === null) {
    return (
      <Speech>
        <span className="sr-only">Tudor is thinking…</span>
        <span className="flex h-6 items-center gap-1.5">
          {["0ms", "160ms", "320ms"].map((animationDelay) => (
            <span key={animationDelay} style={{ animationDelay }} className="size-2 rounded-full bg-accent motion-safe:animate-pulse" />
          ))}
        </span>
      </Speech>
    );
  }
  if (answer.failed) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl bg-danger-soft py-1 pr-1 pl-3.5 text-sm font-medium text-danger">
        <p className="min-w-0 py-1.5 wrap-anywhere">{answer.text}</p>
        <button type="button" onClick={onAskAgain} className="h-11 shrink-0 rounded-lg px-3 font-semibold hover:underline md:h-10">
          Ask again
        </button>
      </div>
    );
  }
  return <Speech>{answer.text}</Speech>;
}

/** Tudor's words, in the colour of his stage and pointing up at him. */
function Speech({ children }: { children: ReactNode }) {
  return (
    <div className="relative self-start rounded-2xl bg-accent-soft px-4 py-3 text-[0.9375rem] leading-relaxed text-pretty wrap-anywhere whitespace-pre-wrap before:absolute before:-top-1.5 before:left-6 before:size-4 before:rotate-45 before:rounded-tl-sm before:bg-accent-soft">
      {children}
    </div>
  );
}
