import { describe, expect, it } from "vitest";
import { parseProgressBackup, serializeProgressBackup } from "./backup";
import { emptyProgress, recordAnswer, weakIds } from "./progress";
import { loadProgress, memoryKV, saveProgress } from "./storage";

describe("progress JSON backup (EINB-10)", () => {
  it("round-trips progress and weak questions without loss", () => {
    let progress = emptyProgress();
    progress = recordAnswer(progress, "q-001", false, 1000);
    progress = recordAnswer(progress, "q-002", true, 2000);
    progress = recordAnswer(progress, "q-002", true, 3000);

    const raw = serializeProgressBackup(progress, new Date("2026-12-22T12:00:00.000Z"));
    const parsed = parseProgressBackup(raw);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.migrated).toBe(false);
    expect(parsed.entryCount).toBe(2);
    expect(parsed.progress).toEqual(progress);
    expect(weakIds(parsed.progress)).toEqual(["q-001"]);
  });

  it("migrates raw v1 progress files and legacy v0 entries safely", () => {
    const rawV1 = JSON.stringify({
      version: 1,
      entries: {
        "q-010": {
          attempts: 2,
          correct: 1,
          wrong: 1,
          streak: 1,
          lastAnswered: 5000,
          lastCorrect: true,
        },
      },
    });
    const resV1 = parseProgressBackup(rawV1);
    expect(resV1.ok).toBe(true);
    if (resV1.ok) {
      expect(resV1.migrated).toBe(true);
      expect(resV1.progress.entries["q-010"]?.wrong).toBe(1);
    }

    const legacyV0 = JSON.stringify({
      version: 0,
      entries: {
        "q-020": { correct: 1, wrong: 2 },
      },
    });
    const resV0 = parseProgressBackup(legacyV0);
    expect(resV0.ok).toBe(true);
    if (resV0.ok) {
      expect(resV0.migrated).toBe(true);
      expect(resV0.progress.entries["q-020"]).toMatchObject({
        attempts: 3,
        correct: 1,
        wrong: 2,
        streak: 0,
        lastAnswered: 0,
        lastCorrect: false,
      });
      expect(weakIds(resV0.progress)).toEqual(["q-020"]);
    }
  });

  it("rejects malformed JSON, wrong shapes, and future versions without wiping saved KV data", () => {
    const kv = memoryKV();
    const existing = recordAnswer(emptyProgress(), "q-001", false, 1234);
    saveProgress(kv, existing);

    const badPayloads = [
      "{not json",
      "[]",
      JSON.stringify({ app: "einbuergerung-trainer", schemaVersion: 99, exportedAt: "2026-12-22", progress: existing }),
      JSON.stringify({ version: 9, entries: {} }),
      JSON.stringify({ app: "other-app", schemaVersion: 1, exportedAt: "2026-12-22", progress: existing }),
      JSON.stringify({ version: 0, entries: { "q-001": { correct: -1, wrong: 0 } } }),
    ];

    for (const payload of badPayloads) {
      const res = parseProgressBackup(payload);
      expect(res.ok).toBe(false);
    }

    const loaded = loadProgress(kv);
    expect(loaded.ok).toBe(true);
    expect(loaded.progress).toEqual(existing);
  });
});
