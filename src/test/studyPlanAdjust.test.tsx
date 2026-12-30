// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyProgress, recordAnswer } from "@/lib/progress";
import { addDays, localDay } from "@/lib/schedule";
import { memoryKV } from "@/lib/storage";
import {
  buildStudySchedule,
  createDefaultStudyPlan,
  deleteStudyPlan,
  getDayType,
  loadStudyPlan,
  markPlanOpened,
  missedDaysNotice,
  pausePlanUntil,
  resumePlan,
  saveStudyPlan,
  setDayOverride,
  STUDY_PLAN_KEY,
} from "@/lib/studyPlan";
import type { Question } from "@/schema";
import { LandProvider } from "@/state/LandContext";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";
import { ThemeProvider } from "@/state/ThemeContext";
import type { ReactNode } from "react";

function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <LandProvider>
          <ProgressProvider>{children}</ProgressProvider>
        </LandProvider>
      </LocaleProvider>
    </ThemeProvider>
  );
}

const questions = (n: number): Pick<Question, "id">[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `q-${String(i + 1).padStart(3, "0")}`,
  }));

const at = (day: string) => {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12).getTime();
};
const START = new Date(2026, 11, 30, 12).getTime();
const TODAY = localDay(START);

/** Every day is a free day with the same minutes, so planned days are easy to count. */
function freePlan() {
  const plan = createDefaultStudyPlan(START);
  return {
    ...plan,
    pattern: ["free" as const],
    days: Object.fromEntries(
      Object.keys(plan.days).map((d) => [d, "free" as const]),
    ),
    overrides: {},
  };
}

describe("EINB-35 study plan adjustments", () => {
  it("notices one missed planned day and redistributes unfinished new questions", () => {
    const plan = markPlanOpened(freePlan(), TODAY);
    const later = addDays(TODAY, 2);
    const notice = missedDaysNotice(plan, later);
    expect(notice).toEqual({ daysAway: 2, missedPlannedDays: 1 });
    const schedule = buildStudySchedule(
      plan,
      questions(60),
      emptyProgress(),
      at(later),
    );
    expect(schedule.today).toBe(later);
    expect(schedule.days[0]?.newQuestions).toBeGreaterThan(0);
  });

  it("notices a week away and does not report a visit on the next day", () => {
    const plan = markPlanOpened(freePlan(), TODAY);
    expect(missedDaysNotice(plan, addDays(TODAY, 1))).toBeNull();
    expect(missedDaysNotice(plan, addDays(TODAY, 8))).toEqual({
      daysAway: 8,
      missedPlannedDays: 7,
    });
  });

  it("changes today from Home-style override and today's session shrinks or grows", () => {
    const plan = freePlan();
    const progress = emptyProgress();
    const before = buildStudySchedule(
      plan,
      questions(300),
      progress,
      START,
    ).todayPlan;
    const night = buildStudySchedule(
      setDayOverride(plan, TODAY, "night"),
      questions(300),
      progress,
      START,
    ).todayPlan;
    const none = buildStudySchedule(
      setDayOverride(plan, TODAY, "none"),
      questions(300),
      progress,
      START,
    ).todayPlan;
    expect(night.minutes).toBeLessThan(before.minutes);
    expect(night.totalQuestions).toBeLessThan(before.totalQuestions);
    expect(none.totalQuestions).toBe(0);
    expect(getDayType(setDayOverride(plan, TODAY, "night"), TODAY)).toBe(
      "night",
    );
  });

  it("updates the following days after more or fewer questions than planned", () => {
    const plan = freePlan();
    const all = questions(120);
    const fresh = buildStudySchedule(plan, all, emptyProgress(), START);
    let progress = emptyProgress();
    for (const q of all.slice(0, 40))
      progress = recordAnswer(progress, q.id, true, START);
    const after = buildStudySchedule(plan, all, progress, START);
    const newLater = (s: typeof fresh) =>
      s.days.slice(1).reduce((sum, d) => sum + d.newQuestions, 0);
    expect(after.unseenTotal).toBe(fresh.unseenTotal - 40);
    expect(newLater(after)).toBeLessThanOrEqual(newLater(fresh));
  });

  it("pauses until a date and resumes earlier", () => {
    const plan = freePlan();
    const paused = pausePlanUntil(plan, addDays(TODAY, 3), START);
    const schedule = buildStudySchedule(
      paused,
      questions(60),
      emptyProgress(),
      START,
    );
    expect(schedule.days[0]?.totalQuestions).toBe(0);
    expect(schedule.days[2]?.totalQuestions).toBe(0);
    expect(schedule.days[3]?.minutes).toBeGreaterThan(0);
    const resumed = resumePlan(paused, START);
    expect(
      buildStudySchedule(resumed, questions(60), emptyProgress(), START).days[0]
        ?.minutes,
    ).toBeGreaterThan(0);
  });

  it("migrates a plan saved by EINB-34 without pause fields", () => {
    const kv = memoryKV();
    const { pausedUntil: _p, lastOpenedDay: _l, ...old } = freePlan();
    void _p;
    void _l;
    kv.setItem(STUDY_PLAN_KEY, JSON.stringify(old));
    const loaded = loadStudyPlan(kv, START);
    expect(loaded?.pausedUntil).toBeNull();
    expect(loaded?.lastOpenedDay).toBeNull();
    expect(loaded?.examDate).toBe(old.examDate);
  });

  it("deletes the plan and keeps question progress", () => {
    const kv = memoryKV();
    saveStudyPlan(kv, freePlan());
    kv.setItem("einb-trainer.progress.v1", JSON.stringify({ keep: true }));
    deleteStudyPlan(kv);
    expect(loadStudyPlan(kv, START)).toBeNull();
    expect(kv.getItem("einb-trainer.progress.v1")).toBe(
      JSON.stringify({ keep: true }),
    );
  });
});

describe("EINB-35 study plan page", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(START);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
  });

  it("asks for confirmation before deleting and keeps progress", async () => {
    saveStudyPlan(localStorage, freePlan());
    localStorage.setItem("einb-trainer.progress.v1", "progress-kept");
    const { StudyPlanPage } = await import("@/pages/StudyPlan");
    render(
      <Providers>
        <StudyPlanPage />
      </Providers>,
    );
    fireEvent.click(screen.getByTestId("plan-delete"));
    expect(loadStudyPlan(localStorage, START)).not.toBeNull();
    fireEvent.click(screen.getByTestId("plan-delete-yes"));
    expect(loadStudyPlan(localStorage, START)).toBeNull();
    expect(localStorage.getItem("einb-trainer.progress.v1")).toBe(
      "progress-kept",
    );
    expect(screen.getByTestId("plan-deleted")).toBeTruthy();
  });
});
