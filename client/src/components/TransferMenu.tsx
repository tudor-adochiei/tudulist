import { CircleAlert, CircleCheck, Download, Upload } from "lucide-react";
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

export function TransferMenu({ tasks, canEdit, onImport }: TransferMenuProps) {
  const [result, setResult] = useState<Result | null>(null);

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setResult(null);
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
      {canEdit && (
        <label className="menu-item relative cursor-pointer outline-offset-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-white">
          <Upload aria-hidden className="size-4.5" />
          Import tasks
          <input type="file" accept=".csv,.json" className="sr-only" onChange={importFile} />
        </label>
      )}
      {result && <ImportResult {...result} />}
      <button
        type="button"
        className="menu-item"
        onClick={() => download("tudulist.csv", "text/csv;charset=utf-8", toCsv(tasks))}
      >
        <Download aria-hidden className="size-4.5" />
        Export CSV
      </button>
      <button
        type="button"
        className="menu-item"
        onClick={() => download("tudulist.json", "application/json", toJson(tasks))}
      >
        <Download aria-hidden className="size-4.5" />
        Export JSON
      </button>
    </div>
  );
}

function ImportResult({ failed, message }: Result) {
  const Icon = failed ? CircleAlert : CircleCheck;
  return (
    <p
      role={failed ? "alert" : "status"}
      className={`my-1 flex animate-enter gap-3 rounded-xl px-3 py-2 text-sm font-medium ${failed ? "bg-danger-soft text-danger" : "text-white"}`}
    >
      <Icon aria-hidden className="mt-px size-4.5" />
      <span className="min-w-0 wrap-anywhere">{message}</span>
    </p>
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
