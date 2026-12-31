import { z } from "zod";
import { LANDS, type Land } from "@/schema";
import { practiceSet } from "./practice";
import { questionsForLand } from "./questions";

/** EINB-36: one unfinished practice session per Land, separate from learning progress. */
export const practiceSessionKey = (land: Land): string =>
  `einb-trainer.practice-session.${land === "Berlin" ? "berlin" : "brandenburg"}.v1`;

export interface SavedPracticeSession {
  version: 1;
  setKey: string;
  order: string[];
  position: number;
  answers: Record<string, number>;
}

const SessionSchema = z.object({
  // Older sessions may have no version; they had the same fields.
  version: z.union([z.literal(0), z.literal(1)]).optional(),
  setKey: z.string(),
  order: z.array(z.string()),
  position: z.number().int().nonnegative(),
  answers: z.record(z.string(), z.number().int().min(0).max(3)),
});

function parse(raw: string) {
  try {
    const result = SessionSchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function practiceQuestions(land: Land, setKey: string) {
  // A direct link to a state set always shows that state's questions.
  if (setKey === "brandenburg") return questionsForLand("Brandenburg");
  if (setKey === "berlin") return questionsForLand("Berlin");
  return questionsForLand(land);
}

export function loadPracticeSession(land: Land): SavedPracticeSession | null {
  try {
    const raw = window.localStorage.getItem(practiceSessionKey(land));
    if (!raw) return null;
    const saved = parse(raw);
    if (!saved || !practiceSet(saved.setKey)) return null;

    const known = new Map(practiceQuestions(land, saved.setKey).map((q) => [q.id, q]));
    const order: string[] = [];
    const seen = new Set<string>();
    let position = 0;
    saved.order.forEach((id, index) => {
      if (!known.has(id) || seen.has(id)) return;
      seen.add(id);
      order.push(id);
      // Unknown ids are skipped. If the current one is unknown, continue with the next known one.
      if (index < saved.position) position += 1;
    });
    if (position >= order.length) return null;

    const answers: Record<string, number> = {};
    for (const id of order) {
      const chosen = Object.hasOwn(saved.answers, id) ? saved.answers[id] : undefined;
      const q = known.get(id);
      if (chosen !== undefined && q && chosen < q.options.length) answers[id] = chosen;
    }
    return { version: 1, setKey: saved.setKey, order, position, answers };
  } catch {
    return null;
  }
}

/** Saves the session. On failure, discard any older copy so a stale session is not resumed. */
export function savePracticeSession(land: Land, session: SavedPracticeSession): boolean {
  const key = practiceSessionKey(land);
  let canDiscardPrevious = false;
  try {
    const storage = window.localStorage;
    const previous = storage.getItem(key);
    if (previous && !parse(previous)) {
      // Keep unreadable data, as progress storage does, before replacing it.
      storage.setItem(`${key}.backup-${Date.now()}`, previous);
    }
    canDiscardPrevious = true;
    storage.setItem(key, JSON.stringify({ ...session, version: 1 }));
    return true;
  } catch {
    if (canDiscardPrevious) clearPracticeSession(land);
    return false;
  }
}

export function clearPracticeSession(land: Land): boolean {
  const key = practiceSessionKey(land);
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** Progress is shared by both Länder, so a reset or import clears both sessions. */
export function clearAllPracticeSessions(): void {
  for (const land of LANDS) clearPracticeSession(land);
}
