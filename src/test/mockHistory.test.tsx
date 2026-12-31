import { describe, expect, it } from "vitest";
import { memoryKV } from "@/lib/storage";
import { mockKey, saveMock, type MockState } from "@/lib/mockStore";
import {
  clearMockHistory,
  deleteMockResult,
  exportMockHistory,
  loadMockHistory,
  MOCK_HISTORY_LIMIT,
  recordMockResult,
} from "@/lib/mockHistory";
import { composeMockTest } from "@/lib/mockTest";
import { questionsForLand } from "@/lib/questions";

function finished(startedAt: number, finishedAt = startedAt + 1000): MockState {
  const ids = composeMockTest(questionsForLand("Brandenburg"));
  return { ids, answers: {}, startedAt, finishedAt, current: 0 };
}

describe("EINB-37 mock test history", () => {
  it("saves a finished test once", () => {
    const kv = memoryKV();
    const state = finished(1000);
    recordMockResult(kv, "Brandenburg", state);
    recordMockResult(kv, "Brandenburg", state);
    expect(loadMockHistory(kv)).toHaveLength(1);
    expect(loadMockHistory(kv)[0]).toMatchObject({ land: "Brandenburg", answered: 0, score: 0 });
  });

  it("records an expired test that was finished at the time limit", () => {
    const kv = memoryKV();
    recordMockResult(kv, "Berlin", finished(5000, 5000 + 60 * 60 * 1000));
    expect(loadMockHistory(kv)[0]?.land).toBe("Berlin");
  });

  it("keeps the latest 50 results per Land", () => {
    const kv = memoryKV();
    for (let i = 0; i < MOCK_HISTORY_LIMIT + 3; i++) recordMockResult(kv, "Brandenburg", finished(i * 10));
    for (let i = 0; i < 2; i++) recordMockResult(kv, "Berlin", finished(100000 + i * 10));
    const all = loadMockHistory(kv);
    expect(all.filter((e) => e.land === "Brandenburg")).toHaveLength(50);
    expect(all.filter((e) => e.land === "Berlin")).toHaveLength(2);
    expect(all.filter((e) => e.land === "Brandenburg")[0]?.finishedAt).toBe(3 * 10 + 1000);
  });

  it("migrates the currently stored finished test once", () => {
    const kv = memoryKV();
    saveMock(kv, finished(2000), mockKey("Brandenburg"));
    expect(loadMockHistory(kv)).toHaveLength(1);
    expect(loadMockHistory(kv)).toHaveLength(1);
  });

  it("keeps Länder separate and deletes one result", () => {
    const kv = memoryKV();
    recordMockResult(kv, "Brandenburg", finished(1));
    recordMockResult(kv, "Berlin", finished(2));
    const berlin = loadMockHistory(kv).find((e) => e.land === "Berlin")!;
    const left = deleteMockResult(kv, berlin.id);
    expect(left).toHaveLength(1);
    expect(left[0]?.land).toBe("Brandenburg");
  });

  it("clears the history on reset and exports it for backups", () => {
    const kv = memoryKV();
    recordMockResult(kv, "Brandenburg", finished(1));
    expect(exportMockHistory(kv)).toHaveLength(1);
    clearMockHistory(kv);
    expect(loadMockHistory(kv)).toHaveLength(0);
  });
});
