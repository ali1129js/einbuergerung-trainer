import { z } from "zod";
import type { KV } from "./storage";
import { loadMock, mockKey, type MockState } from "./mockStore";
import { scoreMockTest } from "./mockTest";
import { BY_ID } from "./questions";

export const MOCK_HISTORY_KEY = "einb-trainer.mockHistory.v1";
export const MOCK_HISTORY_LIMIT = 50;

export type LandName = "Brandenburg" | "Berlin";

export const MockHistoryEntrySchema = z.object({
  id: z.string().min(1),
  land: z.enum(["Brandenburg", "Berlin"]),
  finishedAt: z.number().int().nonnegative(),
  score: z.number().int().min(0),
  answered: z.number().int().min(0),
  mistakesByTopic: z.record(z.string(), z.number().int().min(0)),
  /** EINB-40: wrong or unanswered questions. Older history entries did not store these ids. */
  missedQuestionIds: z.array(z.string()).max(100).optional(),
});
export type MockHistoryEntry = z.infer<typeof MockHistoryEntrySchema>;

const StoreSchema = z.object({
  version: z.literal(1),
  entries: z.array(MockHistoryEntrySchema),
  /** Finished tests already copied from the old single-result storage. */
  migrated: z.array(z.string()).default([]),
});
type Store = z.infer<typeof StoreSchema>;

function emptyStore(): Store {
  return { version: 1, entries: [], migrated: [] };
}

function readStore(kv: KV): Store {
  let raw: string | null;
  try {
    raw = kv.getItem(MOCK_HISTORY_KEY);
  } catch {
    return emptyStore();
  }
  if (!raw) return emptyStore();
  try {
    const parsed = StoreSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : emptyStore();
  } catch {
    return emptyStore();
  }
}

function writeStore(kv: KV, store: Store): void {
  kv.setItem(MOCK_HISTORY_KEY, JSON.stringify(store));
}

export function historyId(land: LandName, state: Pick<MockState, "startedAt" | "finishedAt">): string {
  return land + ":" + state.startedAt + ":" + (state.finishedAt ?? 0);
}

export function entryFromMock(land: LandName, state: MockState): MockHistoryEntry | null {
  if (state.finishedAt === undefined) return null;
  const result = scoreMockTest(state.ids, state.answers, BY_ID);
  const mistakesByTopic: Record<string, number> = {};
  for (const id of result.mistakes) {
    const topic = BY_ID.get(id)?.topic ?? "unknown";
    mistakesByTopic[topic] = (mistakesByTopic[topic] ?? 0) + 1;
  }
  return {
    id: historyId(land, state),
    land,
    finishedAt: state.finishedAt,
    score: result.correct,
    answered: result.answered,
    mistakesByTopic,
    missedQuestionIds: [...result.mistakes],
  };
}

function trimPerLand(entries: MockHistoryEntry[]): MockHistoryEntry[] {
  const kept: MockHistoryEntry[] = [];
  const counts: Record<string, number> = {};
  const newestFirst = [...entries].sort((a, b) => b.finishedAt - a.finishedAt);
  for (const entry of newestFirst) {
    const n = counts[entry.land] ?? 0;
    if (n >= MOCK_HISTORY_LIMIT) continue;
    counts[entry.land] = n + 1;
    kept.push(entry);
  }
  return kept.sort((a, b) => a.finishedAt - b.finishedAt);
}

/** Adds a finished test once. Returns the history after the change. */
export function recordMockResult(kv: KV, land: LandName, state: MockState): MockHistoryEntry[] {
  const entry = entryFromMock(land, state);
  const store = readStore(kv);
  if (!entry || store.entries.some((e) => e.id === entry.id)) return store.entries;
  const next = { ...store, entries: trimPerLand([...store.entries, entry]) };
  writeStore(kv, next);
  return next.entries;
}

/** Copies the currently stored finished mock tests into the history once. */
export function migrateMockHistory(kv: KV): MockHistoryEntry[] {
  const store = readStore(kv);
  let entries = store.entries;
  const migrated = [...store.migrated];
  let changed = false;
  for (const land of ["Brandenburg", "Berlin"] as const) {
    const saved = loadMock(kv, mockKey(land));
    if (!saved || saved.finishedAt === undefined) continue;
    const id = historyId(land, saved);
    const existing = entries.find((entry) => entry.id === id);
    if (existing && existing.missedQuestionIds === undefined) {
      entries = entries.map((entry) =>
        entry.id === id
          ? { ...entry, missedQuestionIds: [...scoreMockTest(saved.ids, saved.answers, BY_ID).mistakes] }
          : entry,
      );
      changed = true;
    }
    if (migrated.includes(id)) continue;
    migrated.push(id);
    changed = true;
    if (!entries.some((e) => e.id === id)) {
      const entry = entryFromMock(land, saved);
      if (entry) entries = trimPerLand([...entries, entry]);
    }
  }
  if (changed) writeStore(kv, { version: 1, entries, migrated });
  return entries;
}

export function loadMockHistory(kv: KV): MockHistoryEntry[] {
  try {
    return migrateMockHistory(kv);
  } catch {
    return [];
  }
}

export function deleteMockResult(kv: KV, id: string): MockHistoryEntry[] {
  const store = readStore(kv);
  const entries = store.entries.filter((e) => e.id !== id);
  writeStore(kv, { ...store, entries });
  return entries;
}

export function clearMockHistory(kv: KV): void {
  const store = readStore(kv);
  writeStore(kv, { version: 1, entries: [], migrated: store.migrated });
}

export function exportMockHistory(kv: KV): MockHistoryEntry[] {
  return readStore(kv).entries;
}

export function importMockHistory(kv: KV, entries: MockHistoryEntry[]): void {
  const store = readStore(kv);
  writeStore(kv, { ...store, entries: trimPerLand(entries) });
}
