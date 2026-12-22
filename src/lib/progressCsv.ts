import type { Question } from "@/schema";
import type { Progress } from "./progress";

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/** RFC-4180 CSV escaping with spreadsheet formula neutralization. */
export function escapeCsvCell(value: string | number): string {
  let s = String(value);
  if (FORMULA_PREFIX.test(s)) {
    s = "'" + s;
  }
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

/** Serialize per-question progress (attempts, correct, last seen) as UTF-8 CSV. */
export function progressToCsv(questions: readonly Question[], progress: Progress): string {
  const header = ["QuestionID", "Topic", "Attempts", "Correct", "LastSeen"].join(",");
  const rows = questions.map((q) => {
    const entry = progress.entries[q.id];
    const attempts = entry?.attempts ?? 0;
    const correct = entry?.correct ?? 0;
    const lastSeen = entry && entry.lastAnswered > 0 ? new Date(entry.lastAnswered).toISOString() : "";
    return [q.id, q.topic, attempts, correct, lastSeen].map(escapeCsvCell).join(",");
  });
  return [header, ...rows].join("\r\n") + "\r\n";
}

export function downloadProgressCsv(questions: readonly Question[], progress: Progress): void {
  const csv = progressToCsv(questions, progress);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `einbuergerung-progress-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
