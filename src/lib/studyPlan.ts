import { z } from "zod";
import defaults from "../../data/study-plan-defaults.json";
import type { Question } from "@/schema";
import type { Progress } from "./progress";
import { addDays, localDay } from "./schedule";
import type { KV } from "./storage";

export const STUDY_PLAN_KEY = "einb-trainer.study-plan.v1";
export const STUDY_PLAN_SCHEMA_VERSION = 1 as const;

export const DAY_TYPES = ["early", "late", "night", "free", "none"] as const;
export type DayType = (typeof DAY_TYPES)[number];

export const DayTypeSchema = z.enum(DAY_TYPES);

export const MinutesPerDayTypeSchema = z.object({
  early: z.number().int().min(0).max(480),
  late: z.number().int().min(0).max(480),
  night: z.number().int().min(0).max(480),
  free: z.number().int().min(0).max(480),
  none: z.number().int().min(0).max(480),
});

export type MinutesPerDayType = z.infer<typeof MinutesPerDayTypeSchema>;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const StudyPlanSchema = z.object({
  version: z.literal(STUDY_PLAN_SCHEMA_VERSION),
  examDate: z.string().regex(DAY_RE).nullable(),
  minutesPerDayType: MinutesPerDayTypeSchema,
  pattern: z.array(DayTypeSchema).min(1).max(28),
  patternStartDate: z.string().regex(DAY_RE),
  /** Map of YYYY-MM-DD -> DayType for the 28-day window and individual overrides. */
  days: z.record(z.string().regex(DAY_RE), DayTypeSchema),
  /** Individual dates explicitly overridden after applying a pattern. */
  overrides: z.record(z.string().regex(DAY_RE), DayTypeSchema),
  updatedAt: z.string().min(1),
  /** EINB-35: the plan is paused on days before this date. Plans saved by EINB-34 get null. */
  pausedUntil: z.string().regex(DAY_RE).nullable().default(null),
  /** EINB-35: the last day the learner opened the plan, used to notice missed days. */
  lastOpenedDay: z.string().regex(DAY_RE).nullable().default(null),
});

export type StudyPlan = z.infer<typeof StudyPlanSchema>;

export const PLAN_WINDOW_DAYS: number = defaults.planWindowDays;
export const DEFAULT_HORIZON_DAYS: number = defaults.defaultHorizonDays;
export const MINUTES_PER_QUESTION: number = defaults.minutesPerQuestion;

export function defaultMinutesPerDayType(): MinutesPerDayType {
  return {
    early: defaults.minutesPerDayType.early,
    late: defaults.minutesPerDayType.late,
    night: defaults.minutesPerDayType.night,
    free: defaults.minutesPerDayType.free,
    none: defaults.minutesPerDayType.none,
  };
}

export function defaultPattern(): DayType[] {
  return defaults.defaultPattern.filter((d): d is DayType =>
    (DAY_TYPES as readonly string[]).includes(d),
  );
}

/** Strict YYYY-MM-DD calendar date validation (rejects 2026-02-30 etc.). */
export function isValidCalendarDay(value: string): boolean {
  if (!DAY_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  const dt = new Date(y, m - 1, d, 12);
  return (
    dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
  );
}

export function diffDays(fromDay: string, toDay: string): number {
  const [fy, fm, fd] = fromDay.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const [ty, tm, td] = toDay.split("-").map(Number) as [number, number, number];
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / 86_400_000);
}

export type ExamDateValidation =
  | { ok: true; examDate: string | null }
  | { ok: false; reason: "invalid" | "past" };

export function validateExamDate(
  raw: string,
  today: string,
): ExamDateValidation {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: true, examDate: null };
  if (!isValidCalendarDay(trimmed)) return { ok: false, reason: "invalid" };
  if (trimmed <= today) return { ok: false, reason: "past" };
  return { ok: true, examDate: trimmed };
}

/** Fill the next `windowDays` starting at `startDate` using a repeating shift pattern. */
export function fillDaysFromPattern(
  startDate: string,
  pattern: readonly DayType[],
  windowDays: number = PLAN_WINDOW_DAYS,
): Record<string, DayType> {
  const safePattern = pattern.length > 0 ? pattern : defaultPattern();
  const out: Record<string, DayType> = {};
  for (let i = 0; i < windowDays; i++) {
    const day = addDays(startDate, i);
    out[day] = safePattern[i % safePattern.length] ?? "free";
  }
  return out;
}

export function createDefaultStudyPlan(now = Date.now()): StudyPlan {
  const today = localDay(now);
  const pattern = defaultPattern();
  return {
    version: STUDY_PLAN_SCHEMA_VERSION,
    examDate: null,
    minutesPerDayType: defaultMinutesPerDayType(),
    pattern,
    patternStartDate: today,
    days: fillDaysFromPattern(today, pattern, PLAN_WINDOW_DAYS),
    overrides: {},
    updatedAt: new Date(now).toISOString(),
    pausedUntil: null,
    lastOpenedDay: null,
  };
}

/** Resolve the day type for any date: explicit override -> stored day -> repeating pattern fallback. */
export function getDayType(plan: StudyPlan, day: string): DayType {
  const ov = plan.overrides[day];
  if (ov) return ov;
  const stored = plan.days[day];
  if (stored) return stored;
  if (plan.pattern.length === 0) return "free";
  const offset = diffDays(plan.patternStartDate, day);
  const idx =
    ((offset % plan.pattern.length) + plan.pattern.length) %
    plan.pattern.length;
  return plan.pattern[idx] ?? "free";
}

export function applyPatternToWindow(
  plan: StudyPlan,
  pattern: readonly DayType[],
  startDate: string,
  now = Date.now(),
  keepOverrides = false,
): StudyPlan {
  const cleanPattern = pattern.length > 0 ? [...pattern] : defaultPattern();
  const filled = fillDaysFromPattern(startDate, cleanPattern, PLAN_WINDOW_DAYS);
  const overrides = keepOverrides ? { ...plan.overrides } : {};
  for (const [d, t] of Object.entries(overrides)) {
    if (d in filled) filled[d] = t;
  }
  return {
    ...plan,
    pattern: cleanPattern,
    patternStartDate: startDate,
    days: filled,
    overrides,
    updatedAt: new Date(now).toISOString(),
  };
}

export function setDayOverride(
  plan: StudyPlan,
  day: string,
  dayType: DayType,
  now = Date.now(),
): StudyPlan {
  return {
    ...plan,
    days: { ...plan.days, [day]: dayType },
    overrides: { ...plan.overrides, [day]: dayType },
    updatedAt: new Date(now).toISOString(),
  };
}

export function questionsForMinutes(minutes: number): number {
  if (minutes <= 0) return 0;
  return Math.max(1, Math.floor(minutes / MINUTES_PER_QUESTION));
}

export interface PlannedDay {
  date: string;
  dayType: DayType;
  minutes: number;
  capacityQuestions: number;
  reviewQuestions: number;
  newQuestions: number;
  totalQuestions: number;
  isReviewOnlyDay: boolean;
  isOverridden: boolean;
}

export interface StudyPlanSchedule {
  today: string;
  horizonEnd: string;
  examDate: string | null;
  days: PlannedDay[];
  todayPlan: PlannedDay;
  unseenTotal: number;
  plannedNewTotal: number;
  remainingUnseen: number;
  totalPlannedMinutes: number;
  suggestedExtraMinutesPerDay: number;
}

/**
 * Compute day-by-day study schedule across the planning horizon.
 * - With an exam date (strictly after today): plans from today through the day before the exam,
 *   keeping the last available study day before the exam for review only (no unseen questions).
 * - Without an exam date: plans the next 14 days (DEFAULT_HORIZON_DAYS).
 */
export function buildStudySchedule(
  plan: StudyPlan,
  questions: readonly Pick<Question, "id">[],
  progress: Progress,
  now = Date.now(),
): StudyPlanSchedule {
  const today = localDay(now);
  const validExam =
    plan.examDate && isValidCalendarDay(plan.examDate) && plan.examDate > today
      ? plan.examDate
      : null;

  const horizonCount = validExam
    ? Math.max(1, diffDays(today, validExam))
    : DEFAULT_HORIZON_DAYS;

  const dates: string[] = [];
  for (let i = 0; i < horizonCount; i++) {
    dates.push(addDays(today, i));
  }

  // Count unseen questions and map existing scheduled due dates onto the horizon
  let unseenTotal = 0;
  const scheduledReviewsByDay: Record<string, number> = {};
  let overdueReviews = 0;

  for (const q of questions) {
    const entry = progress.entries[q.id];
    if (!entry || entry.attempts === 0) {
      unseenTotal++;
    } else if (entry.dueDate) {
      if (entry.dueDate <= today) {
        overdueReviews++;
      } else {
        scheduledReviewsByDay[entry.dueDate] =
          (scheduledReviewsByDay[entry.dueDate] ?? 0) + 1;
      }
    }
  }

  const dayMeta = dates.map((date) => {
    const dayType = getDayType(plan, date);
    const paused = isPausedOn(plan, date);
    const minutes =
      paused || dayType === "none"
        ? 0
        : Math.max(0, plan.minutesPerDayType[dayType] ?? 0);
    const capacity = questionsForMinutes(minutes);
    return {
      date,
      dayType,
      minutes,
      capacity,
      isOverridden: date in plan.overrides,
    };
  });

  // Identify the last study day before the exam (kept review-only when examDate is set)
  let lastStudyDayIndex = -1;
  if (validExam) {
    for (let i = dayMeta.length - 1; i >= 0; i--) {
      if ((dayMeta[i]?.capacity ?? 0) > 0) {
        lastStudyDayIndex = i;
        break;
      }
    }
  }

  // First pass: estimate review load per day (overdue reviews start on the first available day,
  // plus scheduled reviews due on that day) and compute remaining capacity for new questions.
  let pendingReviews = overdueReviews;
  const reviewAlloc: number[] = new Array(dayMeta.length).fill(0);
  const newCapacity: number[] = new Array(dayMeta.length).fill(0);

  for (let i = 0; i < dayMeta.length; i++) {
    const meta = dayMeta[i]!;
    pendingReviews += scheduledReviewsByDay[meta.date] ?? 0;
    if (meta.capacity <= 0) {
      reviewAlloc[i] = 0;
      newCapacity[i] = 0;
      continue;
    }
    const isLastReviewOnly = validExam !== null && i === lastStudyDayIndex;
    const rev = Math.min(meta.capacity, pendingReviews);
    reviewAlloc[i] = rev;
    pendingReviews -= rev;
    newCapacity[i] = isLastReviewOnly ? 0 : Math.max(0, meta.capacity - rev);
  }

  // Second pass: distribute unseen questions proportionally across days with newCapacity
  const totalNewCapacity = newCapacity.reduce((a, b) => a + b, 0);
  const plannedNewTotal = Math.min(unseenTotal, totalNewCapacity);
  const remainingUnseen = Math.max(0, unseenTotal - plannedNewTotal);

  const newAlloc: number[] = new Array(dayMeta.length).fill(0);
  if (plannedNewTotal > 0 && totalNewCapacity > 0) {
    let assigned = 0;
    const remainders: { index: number; frac: number }[] = [];
    for (let i = 0; i < dayMeta.length; i++) {
      const cap = newCapacity[i] ?? 0;
      if (cap <= 0) continue;
      const exact = (plannedNewTotal * cap) / totalNewCapacity;
      const whole = Math.min(cap, Math.floor(exact));
      newAlloc[i] = whole;
      assigned += whole;
      remainders.push({ index: i, frac: exact - whole });
    }
    remainders.sort((a, b) => b.frac - a.frac || a.index - b.index);
    let left = plannedNewTotal - assigned;
    for (const r of remainders) {
      if (left <= 0) break;
      const cap = newCapacity[r.index] ?? 0;
      const cur = newAlloc[r.index] ?? 0;
      if (cur < cap) {
        newAlloc[r.index] = cur + 1;
        left--;
      }
    }
  }

  // If the last study day before exam is review-only and has spare capacity, reserve it for review
  // (already has reviewQuestions from due items; if 0 due, show expected final-day review up to capacity
  // when there are seen or planned-new questions to review).
  const seenOrPlanned = questions.length - remainingUnseen;
  if (validExam !== null && lastStudyDayIndex >= 0 && seenOrPlanned > 0) {
    const meta = dayMeta[lastStudyDayIndex]!;
    const curRev = reviewAlloc[lastStudyDayIndex] ?? 0;
    if (curRev === 0 && meta.capacity > 0) {
      reviewAlloc[lastStudyDayIndex] = Math.min(meta.capacity, seenOrPlanned);
    }
  }

  const days: PlannedDay[] = dayMeta.map((meta, i) => {
    const reviewQuestions = reviewAlloc[i] ?? 0;
    const newQuestions = newAlloc[i] ?? 0;
    const totalQuestions = reviewQuestions + newQuestions;
    const isReviewOnlyDay = validExam !== null && i === lastStudyDayIndex;
    return {
      date: meta.date,
      dayType: meta.dayType,
      minutes: meta.minutes,
      capacityQuestions: meta.capacity,
      reviewQuestions,
      newQuestions,
      totalQuestions,
      isReviewOnlyDay,
      isOverridden: meta.isOverridden,
    };
  });

  const activeStudyDaysForNew = dayMeta.filter(
    (m, i) =>
      m.dayType !== "none" && !(validExam !== null && i === lastStudyDayIndex),
  ).length;
  const suggestedExtraMinutesPerDay =
    remainingUnseen > 0
      ? Math.ceil(
          (remainingUnseen * MINUTES_PER_QUESTION) /
            Math.max(1, activeStudyDaysForNew),
        )
      : 0;

  const todayPlan: PlannedDay = days[0] ?? {
    date: today,
    dayType: "none",
    minutes: 0,
    capacityQuestions: 0,
    reviewQuestions: 0,
    newQuestions: 0,
    totalQuestions: 0,
    isReviewOnlyDay: false,
    isOverridden: false,
  };

  return {
    today,
    horizonEnd: dates[dates.length - 1] ?? today,
    examDate: validExam,
    days,
    todayPlan,
    unseenTotal,
    plannedNewTotal,
    remainingUnseen,
    totalPlannedMinutes: days.reduce((s, d) => s + d.minutes, 0),
    suggestedExtraMinutesPerDay,
  };
}

/** EINB-35: true while the plan is paused on the given day. */
export function isPausedOn(plan: StudyPlan, day: string): boolean {
  return plan.pausedUntil !== null && day < plan.pausedUntil;
}

/** Pauses the plan on every day before `until`. */
export function pausePlanUntil(
  plan: StudyPlan,
  until: string,
  now = Date.now(),
): StudyPlan {
  return {
    ...plan,
    pausedUntil: until,
    updatedAt: new Date(now).toISOString(),
  };
}

export function resumePlan(plan: StudyPlan, now = Date.now()): StudyPlan {
  return { ...plan, pausedUntil: null, updatedAt: new Date(now).toISOString() };
}

export interface MissedDaysNotice {
  /** Calendar days between the last visit and today. */
  daysAway: number;
  /** Of those days, the ones that had planned study time. */
  missedPlannedDays: number;
}

/**
 * EINB-35: when the learner comes back after one or more days, report how many planned study days
 * passed without a visit. Missed days are never marked as failures.
 */
export function missedDaysNotice(
  plan: StudyPlan,
  today: string,
): MissedDaysNotice | null {
  const last = plan.lastOpenedDay;
  if (last === null || last >= today) return null;
  const daysAway = diffDays(last, today);
  if (daysAway < 2) return null;
  let missed = 0;
  for (let i = 1; i < daysAway; i++) {
    const day = addDays(last, i);
    const type = getDayType(plan, day);
    if (
      type !== "none" &&
      (plan.minutesPerDayType[type] ?? 0) > 0 &&
      !isPausedOn(plan, day)
    ) {
      missed++;
    }
  }
  return missed > 0 ? { daysAway, missedPlannedDays: missed } : null;
}

export function markPlanOpened(plan: StudyPlan, today: string): StudyPlan {
  return plan.lastOpenedDay === today
    ? plan
    : { ...plan, lastOpenedDay: today };
}

/** Deletes only the saved plan. Question progress lives under other keys and is kept. */
export function deleteStudyPlan(kv: KV): void {
  // KV has no removeItem, and an empty value reads back as "no plan".
  kv.setItem(STUDY_PLAN_KEY, "");
}

const LegacyStudyPlanV0Schema = z.object({
  version: z.literal(0).optional(),
  examDate: z.string().nullable().optional(),
  minutesPerDayType: MinutesPerDayTypeSchema.partial().optional(),
  pattern: z.array(DayTypeSchema).optional(),
  patternStartDate: z.string().regex(DAY_RE).optional(),
  days: z.record(z.string(), DayTypeSchema).optional(),
  overrides: z.record(z.string(), DayTypeSchema).optional(),
  updatedAt: z.string().optional(),
});

/** Migrate a v0/partial or v1 study plan object to the current v1 schema. */
export function migrateStudyPlan(
  raw: unknown,
  now = Date.now(),
): StudyPlan | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw))
    return null;
  const v1 = StudyPlanSchema.safeParse(raw);
  if (v1.success) return v1.data;

  const rec = raw as Record<string, unknown>;
  if (
    typeof rec.version === "number" &&
    rec.version > STUDY_PLAN_SCHEMA_VERSION
  ) {
    return null;
  }

  const legacy = LegacyStudyPlanV0Schema.safeParse(raw);
  if (!legacy.success) return null;

  const today = localDay(now);
  const pattern =
    legacy.data.pattern && legacy.data.pattern.length > 0
      ? legacy.data.pattern
      : defaultPattern();
  const patternStartDate = legacy.data.patternStartDate ?? today;
  const minutesPerDayType: MinutesPerDayType = {
    ...defaultMinutesPerDayType(),
    ...(legacy.data.minutesPerDayType ?? {}),
  };
  const examDate =
    legacy.data.examDate && isValidCalendarDay(legacy.data.examDate)
      ? legacy.data.examDate
      : null;

  const cleanDays: Record<string, DayType> = fillDaysFromPattern(
    patternStartDate,
    pattern,
    PLAN_WINDOW_DAYS,
  );
  if (legacy.data.days) {
    for (const [k, v] of Object.entries(legacy.data.days)) {
      if (isValidCalendarDay(k)) cleanDays[k] = v;
    }
  }
  const cleanOverrides: Record<string, DayType> = {};
  if (legacy.data.overrides) {
    for (const [k, v] of Object.entries(legacy.data.overrides)) {
      if (isValidCalendarDay(k)) cleanOverrides[k] = v;
    }
  }

  return StudyPlanSchema.parse({
    version: STUDY_PLAN_SCHEMA_VERSION,
    examDate,
    minutesPerDayType,
    pattern,
    patternStartDate,
    days: cleanDays,
    overrides: cleanOverrides,
    updatedAt: legacy.data.updatedAt ?? new Date(now).toISOString(),
  });
}

export function loadStudyPlan(kv: KV, now = Date.now()): StudyPlan | null {
  const raw = kv.getItem(STUDY_PLAN_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return migrateStudyPlan(parsed, now);
  } catch {
    return null;
  }
}

export function saveStudyPlan(kv: KV, plan: StudyPlan): void {
  kv.setItem(STUDY_PLAN_KEY, JSON.stringify(StudyPlanSchema.parse(plan)));
}
