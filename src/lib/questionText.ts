import type { Question } from "@/schema";
import type { Locale } from "@/lib/i18n";
import { buildQuestionSearch } from "@/lib/questionUrl";

const KEYS = ["A", "B", "C", "D"];

/** Plain-text copy of one question (DE/EN labels; question text stays German). */
export function formatQuestionText(
  q: Pick<Question, "id" | "question" | "options" | "answerIndex">,
  locale: Locale,
  opts: { reveal?: boolean; baseUrl?: string } = {},
): string {
  const de = locale === "de";
  const lines: string[] = [];
  lines.push(`${de ? "Frage" : "Question"} ${q.id}`);
  lines.push(q.question.trim());
  lines.push("");
  q.options.forEach((opt, i) => lines.push(`${KEYS[i] ?? String(i + 1)}) ${opt.trim()}`));
  if (opts.reveal) {
    const key = KEYS[q.answerIndex] ?? String(q.answerIndex + 1);
    lines.push("");
    lines.push(`${de ? "Richtige Antwort" : "Correct answer"}: ${key}) ${(q.options[q.answerIndex] ?? "").trim()}`);
  }
  if (opts.baseUrl !== undefined) {
    lines.push("");
    lines.push(`${de ? "Link" : "Link"}: ${opts.baseUrl}${buildQuestionSearch(q.id)}`);
  }
  return lines.join("\n");
}
