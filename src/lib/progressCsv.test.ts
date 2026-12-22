import { describe, expect, it } from "vitest";
import { emptyProgress, recordAnswer } from "./progress";
import { escapeCsvCell, progressToCsv } from "./progressCsv";
import { QUESTIONS } from "./questions";

describe("progressCsv", () => {
  it("escapes commas, quotes, newlines and neutralizes formula prefixes", () => {
    expect(escapeCsvCell("G1")).toBe("G1");
    expect(escapeCsvCell("a,b")).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(escapeCsvCell("+1")).toBe("'+1");
    expect(escapeCsvCell("-1")).toBe("'-1");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
  });

  it("outputs one row per question with attempts, correct count, and ISO last seen", () => {
    const ts = Date.UTC(2026, 11, 22, 18, 0, 0);
    let progress = emptyProgress();
    const firstId = QUESTIONS[0]!.id;
    progress = recordAnswer(progress, firstId, true, ts);
    progress = recordAnswer(progress, firstId, false, ts + 60_000);

    const csv = progressToCsv(QUESTIONS, progress);
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(QUESTIONS.length + 1);
    expect(lines[0]).toBe("QuestionID,Topic,Attempts,Correct,LastSeen");
    expect(lines[1]).toContain(`${firstId},`);
    expect(lines[1]).toContain(`,2,1,${new Date(ts + 60_000).toISOString()}`);
    expect(lines[2]).toMatch(/,0,0,$/);
  });
});
