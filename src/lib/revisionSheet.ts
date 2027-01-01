import type { Land, Question, Topic } from "@/schema";
import type { MockHistoryEntry } from "./mockHistory";
import { weakIds, type Progress } from "./progress";

export type RevisionSource = "weak" | "mock" | "topic";
export type RevisionLimit = 20 | 50 | "all";

export interface RevisionOptions {
  source: RevisionSource;
  topic: Topic;
  limit: RevisionLimit;
}

export interface ArabicRevisionAid {
  enabled: boolean;
  /** Only reviewed explanations from a shipped Arabic aid may be supplied. */
  explanations: Readonly<Record<string, string>>;
}

export function recentMockTests(
  history: readonly MockHistoryEntry[],
  land: Land,
): MockHistoryEntry[] {
  return history
    .filter((entry) => entry.land === land)
    .sort((a, b) => b.finishedAt - a.finishedAt)
    .slice(0, 3);
}

export function questionsForRevisionLand(
  questions: readonly Question[],
  land: Land,
): Question[] {
  return questions.filter((q) => q.section === "general" || q.state === land);
}

export function selectRevisionQuestions(
  questions: readonly Question[],
  land: Land,
  progress: Progress,
  history: readonly MockHistoryEntry[],
  options: RevisionOptions,
): { matching: number; questions: Question[] } {
  const available = questionsForRevisionLand(questions, land);
  const byId = new Map(available.map((q) => [q.id, q]));
  let selected: Question[];
  if (options.source === "topic") {
    selected = available
      .filter((q) => q.topic === options.topic)
      .sort((a, b) => a.catalogNumber - b.catalogNumber);
  } else {
    const ids =
      options.source === "weak"
        ? weakIds(progress)
        : recentMockTests(history, land).flatMap((entry) => entry.missedQuestionIds ?? []);
    selected = [];
    for (const id of new Set(ids)) {
      const q = byId.get(id);
      if (q) selected.push(q);
    }
  }
  return {
    matching: selected.length,
    questions: options.limit === "all" ? selected : selected.slice(0, options.limit),
  };
}

export function arabicRevisionText(
  aid: ArabicRevisionAid | undefined,
  id: string,
): string | undefined {
  if (!aid?.enabled || !Object.hasOwn(aid.explanations, id)) return undefined;
  const text = aid.explanations[id]?.trim();
  return text || undefined;
}
