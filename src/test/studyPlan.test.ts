import { describe, expect, it } from "vitest";
import { parseProgressBackup, serializeProgressBackup } from "@/lib/backup";
import { emptyProgress, recordAnswer } from "@/lib/progress";
import { addDays, localDay } from "@/lib/schedule";
import { memoryKV } from "@/lib/storage";
import {
  applyPatternToWindow,
  buildStudySchedule,
  createDefaultStudyPlan,
  DEFAULT_HORIZON_DAYS,
  getDayType,
  loadStudyPlan,
  migrateStudyPlan,
  PLAN_WINDOW_DAYS,
  saveStudyPlan,
  setDayOverride,
  STUDY_PLAN_KEY,
  validateExamDate,
} from "@/lib/studyPlan";
import type { Question } from "@/schema";

function makeQuestions(n: number): Pick<Question, "id">[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `q-${String(i + 1).padStart(3, "0")}`,
  }));
}

const FIXED_NOW = new Date(2026, 11, 30, 12, 0, 0).getTime(); // 2026-12-30 midday local
const TODAY = localDay(FIXED_NOW);

describe("studyPlan (EINB-34)", () => {
  it("fills 28 days from a repeating shift pattern and allows individual overrides", () => {
    const base = createDefaultStudyPlan(FIXED_NOW);
    const plan = applyPatternToWindow(base, ["early", "late", "night", "free"], TODAY, FIXED_NOW);
    expect(Object.keys(plan.days)).toHaveLength(PLAN_WINDOW_DAYS);
    expect(getDayType(plan, TODAY)).toBe("early");
    expect(getDayType(plan, addDays(TODAY, 1))).toBe("late");
    expect(getDayType(plan, addDays(TODAY, 2))).toBe("night");
    expect(getDayType(plan, addDays(TODAY, 3))).toBe("free");
    expect(getDayType(plan, addDays(TODAY, 4))).toBe("early");

    const day2 = addDays(TODAY, 2);
    const overridden = setDayOverride(plan, day2, "none", FIXED_NOW);
    expect(getDayType(overridden, day2)).toBe("none");
    expect(overridden.overrides[day2]).toBe("none");
    expect(getDayType(overridden, addDays(TODAY, 1))).toBe("late");
  });

  it("allocates zero minutes and zero questions on no-study days", () => {
    const base = createDefaultStudyPlan(FIXED_NOW);
    const plan = applyPatternToWindow(base, ["early", "none"], TODAY, FIXED_NOW);
    const schedule = buildStudySchedule(plan, makeQuestions(50), emptyProgress(), FIXED_NOW);

    expect(schedule.days).toHaveLength(DEFAULT_HORIZON_DAYS);
    expect(schedule.days[0]?.minutes).toBeGreaterThan(0);
    expect(schedule.days[1]?.dayType).toBe("none");
    expect(schedule.days[1]?.minutes).toBe(0);
    expect(schedule.days[1]?.totalQuestions).toBe(0);
  });

  it("keeps the last study day before the exam for review when exam date is tomorrow", () => {
    const tomorrow = addDays(TODAY, 1);
    const base = createDefaultStudyPlan(FIXED_NOW);
    const plan = { ...base, examDate: tomorrow };
    let progress = emptyProgress();
    progress = recordAnswer(progress, "q-001", false, FIXED_NOW - 86_400_000);
    const schedule = buildStudySchedule(plan, makeQuestions(20), progress, FIXED_NOW);

    expect(schedule.days).toHaveLength(1);
    expect(schedule.days[0]?.isReviewOnlyDay).toBe(true);
    expect(schedule.days[0]?.newQuestions).toBe(0);
    expect(schedule.days[0]?.reviewQuestions).toBeGreaterThan(0);
    expect(schedule.remainingUnseen).toBe(19);
  });

  it("validates invalid and past exam dates cleanly", () => {
    expect(validateExamDate("", TODAY)).toEqual({ ok: true, examDate: null });
    expect(validateExamDate("2026-02-30", TODAY)).toEqual({ ok: false, reason: "invalid" });
    expect(validateExamDate("not-a-date", TODAY)).toEqual({ ok: false, reason: "invalid" });
    expect(validateExamDate(TODAY, TODAY)).toEqual({ ok: false, reason: "past" });
    expect(validateExamDate(addDays(TODAY, -5), TODAY)).toEqual({ ok: false, reason: "past" });
    const future = addDays(TODAY, 10);
    expect(validateExamDate(future, TODAY)).toEqual({ ok: true, examDate: future });
  });

  it("reports remaining unseen questions and suggests extra minutes when time is insufficient", () => {
    const base = createDefaultStudyPlan(FIXED_NOW);
    const plan = {
      ...applyPatternToWindow(base, ["night"], TODAY, FIXED_NOW),
      examDate: addDays(TODAY, 5),
      minutesPerDayType: { early: 15, late: 15, night: 6, free: 30, none: 0 },
    };
    const schedule = buildStudySchedule(plan, makeQuestions(100), emptyProgress(), FIXED_NOW);

    expect(schedule.remainingUnseen).toBeGreaterThan(0);
    expect(schedule.plannedNewTotal + schedule.remainingUnseen).toBe(100);
    expect(schedule.suggestedExtraMinutesPerDay).toBeGreaterThan(0);
  });

  it("migrates legacy v0 study plan data without losing settings", () => {
    const legacy = {
      version: 0,
      examDate: addDays(TODAY, 20),
      minutesPerDayType: { early: 30 },
      pattern: ["early", "free"],
      days: { [TODAY]: "night" },
    };
    const migrated = migrateStudyPlan(legacy, FIXED_NOW);
    expect(migrated).not.toBeNull();
    expect(migrated?.version).toBe(1);
    expect(migrated?.minutesPerDayType.early).toBe(30);
    expect(migrated?.minutesPerDayType.free).toBe(45);
    expect(migrated?.days[TODAY]).toBe("night");

    const kv = memoryKV({ [STUDY_PLAN_KEY]: JSON.stringify(legacy) });
    const loaded = loadStudyPlan(kv, FIXED_NOW);
    expect(loaded?.version).toBe(1);
    expect(loaded?.examDate).toBe(addDays(TODAY, 20));
  });

  it("round-trips study plan through storage and JSON backup", () => {
    const kv = memoryKV();
    const base = createDefaultStudyPlan(FIXED_NOW);
    const plan = setDayOverride(
      { ...base, examDate: addDays(TODAY, 15) },
      addDays(TODAY, 1),
      "none",
      FIXED_NOW,
    );
    saveStudyPlan(kv, plan);
    expect(loadStudyPlan(kv, FIXED_NOW)).toEqual(plan);

    const progress = recordAnswer(emptyProgress(), "q-001", true, FIXED_NOW);
    const raw = serializeProgressBackup(progress, new Date(FIXED_NOW), plan);
    const parsed = parseProgressBackup(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.studyPlan).toEqual(plan);
    expect(parsed.progress.entries["q-001"]?.correct).toBe(1);
  });
});
