import { TOPICS, type Question, type Topic } from "@/schema";

export const WEAK_SORTS = ["default", "misses", "number"] as const;
export type WeakSort = (typeof WEAK_SORTS)[number];

export interface WeakRow {
  id: string;
  /** Question text (German, as in the official catalogue). */
  text: string;
  /** How often the question was answered wrong. */
  wrong: number;
  /** Topic of the question (one of the 8 topics, Bundesländer included). */
  topic: Topic;
}

export const ALL_TOPICS = "all" as const;
export type WeakTopicFilter = Topic | typeof ALL_TOPICS;

export function isWeakTopicFilter(value: string): value is WeakTopicFilter {
  return value === ALL_TOPICS || (TOPICS as readonly string[]).includes(value);
}

export function isWeakSort(value: string): value is WeakSort {
  return (WEAK_SORTS as readonly string[]).includes(value);
}

/** Lower-case and strip accents so "ubung" also finds "Übung". */
export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Build rows for the weak ids, keeping the incoming (default) order. */
export function buildWeakRows(
  ids: readonly string[],
  byId: ReadonlyMap<string, Question>,
  wrongOf: (id: string) => number,
): WeakRow[] {
  const rows: WeakRow[] = [];
  for (const id of ids) {
    const q = byId.get(id);
    if (!q) continue;
    rows.push({ id, text: q.question, wrong: wrongOf(id), topic: q.topic });
  }
  return rows;
}

/** Keep rows whose id or question text contains every word of the query. */
export function searchWeakRows(rows: readonly WeakRow[], query: string): WeakRow[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...rows];
  return rows.filter((row) => {
    const haystack = normalizeSearch(`${row.id} ${row.text}`);
    return words.every((w) => haystack.includes(w));
  });
}

/** Split an id such as "BB10" or "G123" into its prefix and number. */
function idParts(id: string): { prefix: string; num: number } {
  const m = /^([A-Za-z]+)(\d+)$/.exec(id);
  return m ? { prefix: m[1] ?? "", num: Number(m[2]) } : { prefix: id, num: Number.POSITIVE_INFINITY };
}

export function compareQuestionIds(a: string, b: string): number {
  const pa = idParts(a);
  const pb = idParts(b);
  return pa.prefix.localeCompare(pb.prefix) || pa.num - pb.num || a.localeCompare(b);
}

/** Keep rows of one topic, or all rows for "all". */
export function filterWeakRowsByTopic(rows: readonly WeakRow[], topic: WeakTopicFilter): WeakRow[] {
  if (topic === ALL_TOPICS) return [...rows];
  return rows.filter((row) => row.topic === topic);
}

/** Sort a copy: "default" keeps the given order, "misses" most wrong first, "number" by question id. */
export function sortWeakRows(rows: readonly WeakRow[], sort: WeakSort): WeakRow[] {
  const out = [...rows];
  if (sort === "misses") {
    out.sort((a, b) => b.wrong - a.wrong || compareQuestionIds(a.id, b.id));
  } else if (sort === "number") {
    out.sort((a, b) => compareQuestionIds(a.id, b.id));
  }
  return out;
}

export function filterAndSortWeakRows(
  rows: readonly WeakRow[],
  query: string,
  sort: WeakSort,
  topic: WeakTopicFilter = ALL_TOPICS,
): WeakRow[] {
  return sortWeakRows(filterWeakRowsByTopic(searchWeakRows(rows, query), topic), sort);
}
