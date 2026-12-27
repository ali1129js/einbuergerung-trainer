import { z } from "zod";
import type { KV } from "./storage";
import { MOCK_TOTAL } from "./mockTest";

export const MOCK_KEY = "einb-trainer.mock.v1";

export const MockStateSchema = z.object({
  ids: z.array(z.string()).length(MOCK_TOTAL),
  answers: z.record(z.string(), z.number().int().min(0).max(3)),
  startedAt: z.number().int().nonnegative(),
  finishedAt: z.number().int().nonnegative().optional(),
  current: z.number().int().min(0).max(MOCK_TOTAL - 1),
  /** EINB-29: questions marked for review. Older saved tests have no marks. */
  flagged: z.array(z.string()).max(MOCK_TOTAL).optional(),
});
export type MockState = z.infer<typeof MockStateSchema>;

/** Invalid or missing data -> null (a mock test is disposable; nothing to back up). */
/** Berlin keeps its own mock test; Brandenburg keeps the original key. */
export const BERLIN_MOCK_KEY = "einb-trainer.mock.berlin.v1";

export function mockKey(land: "Brandenburg" | "Berlin"): string {
  return land === "Berlin" ? BERLIN_MOCK_KEY : MOCK_KEY;
}

export function loadMock(kv: KV, key: string = MOCK_KEY): MockState | null {
  const raw = kv.getItem(key);
  if (!raw) return null;
  try {
    const r = MockStateSchema.safeParse(JSON.parse(raw));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export function saveMock(kv: KV, s: MockState | null, key: string = MOCK_KEY): void {
  kv.setItem(key, s ? JSON.stringify(MockStateSchema.parse(s)) : "");
}
