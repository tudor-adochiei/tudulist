import { useState, type ChangeEvent } from "react";
import type { Task, TaskDraft } from "../../../shared/types.ts";
import { parseTasksFile, toCsv, toJson } from "../lib/transfer.ts";

interface TransferMenuProps {
  tasks: Task[];
  canEdit: boolean;
  onImport: (drafts: TaskDraft[]) => Promise<void>;
}

interface Result {
  failed: boolean;
  message: string;
}

const ITEM =
  "inline-flex min-h-10 cursor-pointer items-center rounded-md px-3 text-sm font-medium text-pen hover:bg-pen-soft";

export function TransferMenu({ tasks, canEdit, onImport }: TransferMenuProps) {
  const [result, setResult] = useState<Result | null>(null);

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const drafts = parseTasksFile(file.name, await file.text());
      await onImport(drafts);
      setResult({ failed: false, message: importedMessage(drafts.length) });
    } catch (error) {
      setResult({ failed: true, message: (error as Error).message });
    } finally {
      input.value = "";
    }
  }

  return (
    <div role="group" aria-label="Import and export">
      <div className="inline-flex flex-wrap rounded-lg border border-line bg-sheet p-0.5">
        <button
          type="button"
          className={ITEM}
          onClick={() => download("tudulist.csv", "text/csv;charset=utf-8", toCsv(tasks))}
        >
          Export CSV
        </button>
        <button
          type="button"
          className={ITEM}
          onClick={() => download("tudulist.json", "application/json", toJson(tasks))}
        >
          Export JSON
        </button>
        {canEdit && (
          <label
            className={`${ITEM} relative has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-pen`}
          >
            Import tasks
            <input type="file" accept=".csv,.json" className="sr-only" onChange={importFile} />
          </label>
        )}
      </div>
      {result && (
        <p
          role={result.failed ? "alert" : "status"}
          className={`mt-2 text-sm ${result.failed ? "font-medium text-ink" : "text-ink-soft"}`}
        >
          {result.message}
        </p>
      )}
    </div>
  );
}

function importedMessage(count: number): string {
  return `Imported ${count} ${count === 1 ? "task" : "tasks"}`;
}

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
