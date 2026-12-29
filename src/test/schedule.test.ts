import { describe, expect, it } from "vitest";
import { parseProgressBackup, serializeProgressBackup } from "@/lib/backup";
import { emptyProgress, recordAnswer, type Progress } from "@/lib/progress";
import { addDays, dueIds, isDue, localDay } from "@/lib/schedule";
import { loadProgress, memoryKV, PROGRESS_KEY } from "@/lib/storage";

const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h).getTime();

function answerDays(id: string, answers: [number, boolean][], start = emptyProgress()): Progress {
  return answers.reduce((p, [day, correct]) => recordAnswer(p, id, correct, day), start);
}

describe("review scheduling (EINB-32)", () => {
  it("schedules 1, 3, 7, 14 and 30 days after successive correct answers on later days", () => {
    let p = emptyProgress();
    const expected = [1, 3, 7, 14, 30, 30];
    expected.forEach((interval, i) => {
      p = recordAnswer(p, "G1", true, at(2027, 1, 1 + i));
      const e = p.entries.G1!;
      expect(e.reviewIntervalDays).toBe(interval);
      expect(e.scheduledOn).toBe(localDay(at(2027, 1, 1 + i)));
      expect(e.dueDate).toBe(addDays(localDay(at(2027, 1, 1 + i)), interval));
    });
  });

  it("makes a wrong answer due the next day and restarts the intervals", () => {
    let p = answerDays("G1", [
      [at(2027, 1, 1), true],
      [at(2027, 1, 2), true],
      [at(2027, 1, 5), true],
    ]);
    expect(p.entries.G1!.reviewIntervalDays).toBe(7);
    p = recordAnswer(p, "G1", false, at(2027, 1, 12));
    expect(p.entries.G1).toMatchObject({ reviewIntervalDays: 1, dueDate: "2027-01-13" });
    p = recordAnswer(p, "G1", true, at(2027, 1, 13));
    expect(p.entries.G1).toMatchObject({ reviewIntervalDays: 1, dueDate: "2027-01-14" });
    p = recordAnswer(p, "G1", true, at(2027, 1, 14));
    expect(p.entries.G1!.reviewIntervalDays).toBe(3);
  });

  it("changes the schedule only on the first answer to a question on a day", () => {
    let p = recordAnswer(emptyProgress(), "G1", true, at(2027, 1, 1, 9));
    const first = p.entries.G1!;
    p = recordAnswer(p, "G1", true, at(2027, 1, 1, 9));
    p = recordAnswer(p, "G1", false, at(2027, 1, 1, 20));
    expect(p.entries.G1).toMatchObject({
      reviewIntervalDays: first.reviewIntervalDays,
      dueDate: first.dueDate,
      attempts: 3,
      wrong: 1,
    });
    // The next day the answer counts again.
    p = recordAnswer(p, "G1", true, at(2027, 1, 2));
    expect(p.entries.G1!.reviewIntervalDays).toBe(3);
  });

  it("keeps overdue questions due after several weeks away and never resets them", () => {
    const p = recordAnswer(emptyProgress(), "G1", true, at(2027, 1, 1));
    const later = at(2027, 2, 15);
    expect(isDue(p.entries.G1, at(2027, 1, 1))).toBe(false);
    expect(isDue(p.entries.G1, at(2027, 1, 2))).toBe(true);
    expect(isDue(p.entries.G1, later)).toBe(true);
    expect(dueIds(p, later)).toEqual(["G1"]);
    expect(p.entries.G1!.dueDate).toBe("2027-01-02");
  });

  it("uses local calendar days across daylight saving changes", () => {
    // Germany: clocks go forward on 28 March 2027 and back on 31 October 2027.
    let p = recordAnswer(emptyProgress(), "G1", true, at(2027, 3, 27, 23));
    expect(p.entries.G1!.dueDate).toBe("2027-03-28");
    p = recordAnswer(p, "G1", true, at(2027, 3, 28, 23));
    expect(p.entries.G1!.reviewIntervalDays).toBe(3);
    expect(p.entries.G1!.dueDate).toBe("2027-03-31");
    p = recordAnswer(emptyProgress(), "G2", true, at(2027, 10, 30, 23));
    expect(p.entries.G2!.dueDate).toBe("2027-10-31");
    p = recordAnswer(p, "G2", true, at(2027, 10, 31, 23));
    expect(p.entries.G2!.dueDate).toBe("2027-11-03");
    expect(addDays("2027-03-27", 3)).toBe("2027-03-30");
    expect(addDays("2027-10-30", 3)).toBe("2027-11-02");
  });

  it.each([
    ["Brandenburg", "G1", "G2"],
    ["Berlin", "BE1", "BE2"],
  ])("migrates saved %s progress without losing counts", (_land, a, b) => {
    const old = {
      version: 1,
      entries: {
        [a]: { attempts: 4, correct: 3, wrong: 1, streak: 2, lastAnswered: at(2026, 12, 1), lastCorrect: true },
        [b]: { attempts: 2, correct: 1, wrong: 1, streak: 0, lastAnswered: at(2026, 12, 3), lastCorrect: false },
      },
    };
    const kv = memoryKV({ [PROGRESS_KEY]: JSON.stringify(old) });
    const loaded = loadProgress(kv);
    expect(loaded.ok).toBe(true);
    expect(loaded.progress.entries[a]).toEqual({
      ...old.entries[a],
      reviewIntervalDays: 3,
      reviewStep: 1,
      scheduledOn: "2026-12-01",
      dueDate: "2026-12-04",
    });
    expect(loaded.progress.entries[b]).toEqual({
      ...old.entries[b],
      reviewIntervalDays: 1,
      reviewStep: -1,
      scheduledOn: "2026-12-03",
      dueDate: "2026-12-04",
    });
    // The stored text is not rewritten until the next answer is saved.
    expect(kv.data[PROGRESS_KEY]).toBe(JSON.stringify(old));
  });

  it("round-trips the schedule through a backup and still imports old backups", () => {
    let p = answerDays("G1", [
      [at(2027, 1, 1), true],
      [at(2027, 1, 2), true],
    ]);
    p = recordAnswer(p, "BE1", false, at(2027, 1, 2));
    const backup = serializeProgressBackup(p, new Date(at(2027, 1, 3)));
    const parsed = parseProgressBackup(backup);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.progress).toEqual(p);

    const oldBackup = JSON.stringify({
      app: "einbuergerung-trainer",
      schemaVersion: 1,
      exportedAt: "2026-12-01T10:00:00.000Z",
      progress: {
        version: 1,
        entries: {
          BE3: { attempts: 5, correct: 5, wrong: 0, streak: 5, lastAnswered: at(2026, 11, 20), lastCorrect: true },
        },
      },
    });
    const old = parseProgressBackup(oldBackup);
    expect(old.ok).toBe(true);
    if (old.ok) {
      expect(old.progress.entries.BE3).toMatchObject({
        attempts: 5,
        streak: 5,
        reviewIntervalDays: 30,
        dueDate: "2026-12-20",
      });
    }
  });
});
