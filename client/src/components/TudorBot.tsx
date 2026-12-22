import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type Ref } from "react";
import { QUESTION_MAX_LENGTH } from "../../../shared/types.ts";
import { askTudor } from "../lib/api.ts";

const QUICK_QUESTION = "What do I have to do?";

interface Message {
  from: "me" | "tudor";
  text: string;
}

function errorText(error: unknown): string {
  // fetch throws a TypeError when the server cannot be reached.
  if (error instanceof TypeError) return "Tudor can't be reached. Check your connection and ask again.";
  return error instanceof Error ? error.message : "Something went wrong. Ask again.";
}

export function TudorBot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const lastQuestion = useRef<HTMLParagraphElement>(null);
  const lastQuestionIndex = messages.findLastIndex(({ from }) => from === "me");

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  // An answer starts with what to do first, so the question above it goes to the top of the panel.
  useEffect(() => {
    lastQuestion.current?.scrollIntoView();
  }, [open, messages, thinking, error]);

  function addMessage(message: Message) {
    setMessages((previous) => [...previous, message]);
  }

  async function ask(text: string) {
    if (thinking) return;
    addMessage({ from: "me", text });
    setError(null);
    setThinking(true);
    try {
      const { reply } = await askTudor(text);
      addMessage({ from: "tudor", text: reply });
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setThinking(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = question.trim();
    if (!text || thinking) return;
    setQuestion("");
    void ask(text);
  }

  function close() {
    setOpen(false);
    openButton.current?.focus();
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape") close();
  }

  return (
    <>
      <button
        ref={openButton}
        type="button"
        aria-expanded={open}
        tabIndex={open ? -1 : 0}
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-30 flex size-16 items-center justify-center rounded-full bg-pen text-center font-hand text-sm leading-tight font-bold text-sheet shadow-lg transition-colors hover:bg-ink"
      >
        Ask Tudor
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Tudor"
          tabIndex={-1}
          onKeyDown={closeOnEscape}
          className="fixed inset-x-0 bottom-0 z-40 flex max-h-[85dvh] flex-col border-t border-line bg-paper shadow-2xl sm:inset-x-auto sm:right-4 sm:bottom-4 sm:max-h-[32rem] sm:w-[22rem] sm:rounded-lg sm:border"
        >
          <header className="flex items-center justify-between border-b border-line py-1 pr-1 pl-4">
            <h2 className="font-hand text-xl font-bold">Tudor</h2>
            <button
              type="button"
              onClick={close}
              className="min-h-11 rounded-md px-3 text-sm font-medium text-pen hover:bg-pen-soft"
            >
              Close
            </button>
          </header>

          <div aria-live="polite" className="flex min-h-40 flex-1 scroll-pt-4 flex-col gap-3 overflow-y-auto p-4">
            {messages.length === 0 && (
              <TudorNote text="Ask me what comes first. I only look at your own pending tasks." />
            )}
            {messages.map((message, index) =>
              message.from === "tudor" ? (
                <TudorNote key={index} text={message.text} />
              ) : (
                <MyQuestion key={index} text={message.text} ref={index === lastQuestionIndex ? lastQuestion : null} />
              ),
            )}
            {thinking && <p className="font-hand text-ink-soft">Tudor is thinking…</p>}
            {error && (
              <p className="rounded-md border border-ink px-3 py-2 text-sm font-medium">{error}</p>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-line bg-sheet p-3 sm:rounded-b-lg">
            <button
              type="button"
              aria-disabled={thinking}
              onClick={() => void ask(QUICK_QUESTION)}
              className="min-h-11 rounded-md border border-pen px-3 text-sm font-medium text-pen hover:bg-pen-soft aria-disabled:opacity-60"
            >
              {QUICK_QUESTION}
            </button>
            <form onSubmit={submit} className="flex gap-2">
              <input
                ref={field}
                type="text"
                aria-label="Question for Tudor"
                placeholder="Or ask something else"
                autoComplete="off"
                maxLength={QUESTION_MAX_LENGTH}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                className="min-h-11 min-w-0 flex-1 rounded-md border border-line bg-sheet px-3 text-base text-ink placeholder:text-ink-soft"
              />
              <button
                type="submit"
                aria-disabled={thinking}
                className="min-h-11 rounded-md bg-pen px-4 text-sm font-medium text-sheet hover:bg-ink aria-disabled:opacity-60"
              >
                Send
              </button>
            </form>
          </div>
        </section>
      )}
    </>
  );
}

function TudorNote({ text }: { text: string }) {
  return (
    <p className="mr-6 -rotate-[0.5deg] self-start rounded-sm border border-line bg-sheet px-4 py-3 font-hand leading-relaxed wrap-anywhere whitespace-pre-wrap text-ink shadow-sm">
      {text}
    </p>
  );
}

function MyQuestion({ text, ref }: { text: string; ref: Ref<HTMLParagraphElement> }) {
  return (
    <p ref={ref} className="ml-6 self-end rounded-md bg-pen-soft px-3 py-2 text-sm wrap-anywhere whitespace-pre-wrap text-ink">
      {text}
    </p>
  );
}
