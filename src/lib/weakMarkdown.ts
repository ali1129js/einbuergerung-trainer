import type { Question } from "@/schema";
import type { Locale } from "./i18n";
import type { Progress } from "./progress";
import { buildQuestionSearch } from "./questionUrl";

/** Escape pipe characters and collapse newlines so text stays inside a single Markdown table cell. */
export function escapeMarkdownCell(value: string): string {
  return value
    .replace(/\r\n?|\n/g, " ")
    .replace(/\|/g, "\\|")
    .trim();
}

/** Format the user's weak questions as a DE or EN Markdown table with ?q= links. */
export function formatWeakMarkdown(
  ids: readonly string[],
  byId: ReadonlyMap<string, Question>,
  progress: Progress,
  locale: Locale,
  opts: { baseUrl?: string } = {},
): string {
  const isDe = locale === "de";
  const baseUrl = opts.baseUrl ?? "";

  const rows: string[] = [];
  for (const id of ids) {
    const q = byId.get(id);
    const entry = progress.entries[id];
    if (!q || !entry) continue;
    const text = escapeMarkdownCell(q.question);
    const href = `${baseUrl}${buildQuestionSearch(q.id)}`;
    rows.push(`| ${q.id} | ${text} | ${entry.wrong}× | [${q.id}](${href}) |`);
  }

  const lines: string[] = [
    isDe ? "# Einbürgerungstrainer — Schwachstellen" : "# Einbürgerungstrainer — Weak Questions",
    "",
    isDe ? `**Schwachstellen:** ${rows.length}` : `**Weak questions:** ${rows.length}`,
    "",
    isDe ? "| Nr. | Frage | Falsch | Link |" : "| # | Question | Wrong | Link |",
    "| --- | --- | ---: | --- |",
    ...rows,
  ];

  return lines.join("\n") + "\n";
}

/** Trigger a UTF-8 .md file download of the weak questions table. */
export function downloadWeakMarkdown(
  ids: readonly string[],
  byId: ReadonlyMap<string, Question>,
  progress: Progress,
  locale: Locale,
  opts: { baseUrl?: string } = {},
): void {
  const md = formatWeakMarkdown(ids, byId, progress, locale, opts);
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `einbuergerung-weak-${new Date().toISOString().slice(0, 10)}.md`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
