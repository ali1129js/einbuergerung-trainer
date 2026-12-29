import intervals from "../../data/review-intervals.json";
import type { Entry, Progress } from "./progress";

/** Review intervals in local calendar days, from data/review-intervals.json. */
export const CORRECT_INTERVALS: readonly number[] = intervals.correctDays;
export const WRONG_INTERVAL: number = intervals.wrongDays;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Local calendar day of a timestamp, as YYYY-MM-DD. */
export function localDay(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

/** Adds calendar days to a local day. Uses midday so daylight saving changes cannot shift the date. */
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return localDay(new Date(y, m - 1, d + days, 12).getTime());
}

export interface Schedule {
  reviewIntervalDays: number;
  dueDate: string;
  scheduledOn: string;
  /** Position in the correct-answer intervals, or -1 after a wrong answer (interval reset). */
  reviewStep: number;
}

/**
 * Schedule after one answer on local day "today". Only the first answer to a question on a
 * given day changes its schedule, so repeating it on the same day keeps the earlier schedule.
 */
export function scheduleAfterAnswer(prev: Entry | undefined, correct: boolean, now: number): Schedule | null {
  const today = localDay(now);
  if (
    prev?.scheduledOn === today &&
    prev.dueDate &&
    prev.reviewIntervalDays !== undefined &&
    prev.reviewStep !== undefined
  ) {
    return {
      reviewIntervalDays: prev.reviewIntervalDays,
      dueDate: prev.dueDate,
      scheduledOn: prev.scheduledOn,
      reviewStep: prev.reviewStep,
    };
  }
  if (!correct) {
    return {
      reviewIntervalDays: WRONG_INTERVAL,
      dueDate: addDays(today, WRONG_INTERVAL),
      scheduledOn: today,
      reviewStep: -1,
    };
  }
  const previousStep = prev?.reviewStep ?? migratedStep(prev);
  const step = Math.min(previousStep + 1, CORRECT_INTERVALS.length - 1);
  const interval = CORRECT_INTERVALS[step] ?? 1;
  return {
    reviewIntervalDays: interval,
    dueDate: addDays(today, interval),
    scheduledOn: today,
    reviewStep: step,
  };
}

/** Step of an entry without a stored step: -1 if last answered wrong, else from the streak. */
function migratedStep(e: Pick<Entry, "lastCorrect" | "streak"> | undefined): number {
  if (!e) return -1;
  if (!e.lastCorrect) return -1;
  return Math.min(Math.max(e.streak, 1), CORRECT_INTERVALS.length) - 1;
}

/** Interval for an entry saved before scheduling existed, from its last result and streak. */
export function migratedInterval(e: Pick<Entry, "lastCorrect" | "streak">): number {
  if (!e.lastCorrect) return WRONG_INTERVAL;
  const index = Math.min(Math.max(e.streak, 1), CORRECT_INTERVALS.length) - 1;
  return CORRECT_INTERVALS[index] ?? 1;
}

/** Gives an entry without a schedule one based on lastAnswered, lastCorrect and streak. */
export function migrateEntry(e: Entry): Entry {
  if (
    e.dueDate !== undefined &&
    e.reviewIntervalDays !== undefined &&
    e.scheduledOn !== undefined &&
    e.reviewStep !== undefined
  ) {
    return e;
  }
  const interval = e.reviewIntervalDays ?? migratedInterval(e);
  const answeredOn = localDay(e.lastAnswered);
  return {
    ...e,
    reviewIntervalDays: interval,
    dueDate: addDays(answeredOn, interval),
    scheduledOn: e.scheduledOn ?? answeredOn,
    reviewStep: migratedStep(e),
  };
}

export function migrateProgress(p: Progress): Progress {
  const entries: Record<string, Entry> = {};
  for (const [id, e] of Object.entries(p.entries)) entries[id] = migrateEntry(e);
  return { ...p, entries };
}

/** Due today or overdue. Missed days never reset a question; overdue questions stay due. */
export function isDue(e: Entry | undefined, now: number): boolean {
  return !!e && e.dueDate !== undefined && DAY_RE.test(e.dueDate) && e.dueDate <= localDay(now);
}

export function dueIds(p: Progress, now: number): string[] {
  return Object.entries(p.entries)
    .filter(([, e]) => isDue(e, now))
    .sort(([, a], [, b]) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
    .map(([id]) => id);
}

import type { Question } from "@/schema";
import type { KV } from "./storage";

export const REVIEW_SIZE_KEY = "einb-trainer.review-size.v1";
export const REVIEW_INCLUDE_NEW_KEY = "einb-trainer.review-include-new.v1";
export const REVIEW_SIZES = [5, 10, 20] as const;
export type ReviewSize = (typeof REVIEW_SIZES)[number];
export const DEFAULT_REVIEW_SIZE: ReviewSize = 10;

export function loadReviewSize(kv: KV): ReviewSize {
  try {
    const raw = kv.getItem(REVIEW_SIZE_KEY);
    const n = raw ? Number(raw) : NaN;
    if (n === 5 || n === 10 || n === 20) return n;
  } catch {
    // ignore storage errors
  }
  return DEFAULT_REVIEW_SIZE;
}

export function saveReviewSize(kv: KV, size: ReviewSize): void {
  try {
    kv.setItem(REVIEW_SIZE_KEY, String(size));
  } catch {
    // ignore storage errors
  }
}

export function loadReviewIncludeNew(kv: KV): boolean {
  try {
    return kv.getItem(REVIEW_INCLUDE_NEW_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveReviewIncludeNew(kv: KV, includeNew: boolean): void {
  try {
    kv.setItem(REVIEW_INCLUDE_NEW_KEY, includeNew ? "1" : "0");
  } catch {
    // ignore storage errors
  }
}

/**
 * Due questions for the selected Land, ordered most overdue first.
 * On the same due date, previously wrong questions come before others.
 */
export function dueQuestionsForLand(
  questions: readonly Question[],
  p: Progress,
  now: number,
): Question[] {
  const due = questions.filter((q) => isDue(p.entries[q.id], now));
  return due.sort((a, b) => {
    const ea = p.entries[a.id]!;
    const eb = p.entries[b.id]!;
    const dateCmp = (ea.dueDate ?? "").localeCompare(eb.dueDate ?? "");
    if (dateCmp !== 0) return dateCmp;
    const aWrong = !ea.lastCorrect || ea.wrong > 0 ? 0 : 1;
    const bWrong = !eb.lastCorrect || eb.wrong > 0 ? 0 : 1;
    if (aWrong !== bWrong) return aWrong - bWrong;
    if (!ea.lastCorrect !== !eb.lastCorrect) return ea.lastCorrect ? 1 : -1;
    if (ea.wrong !== eb.wrong) return eb.wrong - ea.wrong;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Builds a short review session of up to `size` questions.
 * Adds unseen questions only if fewer than `size` are due and `includeNew` is enabled.
 */
export function composeReviewSession(
  questions: readonly Question[],
  p: Progress,
  now: number,
  size: ReviewSize,
  includeNew: boolean,
): Question[] {
  const due = dueQuestionsForLand(questions, p, now);
  const picked = due.slice(0, size);
  if (includeNew && picked.length < size) {
    const needed = size - picked.length;
    const unseen = questions.filter((q) => !p.entries[q.id]).slice(0, needed);
    picked.push(...unseen);
  }
  return picked;
}

/**
 * Earliest future review due date (> today) among questions of the selected Land, or null if none.
 */
export function nextDueDateForLand(
  questions: readonly Question[],
  p: Progress,
  now: number,
): string | null {
  const today = localDay(now);
  let earliest: string | null = null;
  for (const q of questions) {
    const d = p.entries[q.id]?.dueDate;
    if (!d || !DAY_RE.test(d)) continue;
    if (d > today && (earliest === null || d < earliest)) {
      earliest = d;
    }
  }
  return earliest;
}

/** Timezone-safe display formatting of a YYYY-MM-DD local calendar day. */
export function formatDueDate(isoDay: string, locale: "de" | "en"): string {
  const [y, m, d] = isoDay.split("-").map(Number) as [number, number, number];
  if (locale === "de") {
    return `${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}.${y}`;
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
