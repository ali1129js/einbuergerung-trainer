import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { fill } from "@/lib/i18n";
import { addDays, formatDueDate, localDay } from "@/lib/schedule";
import { browserKV } from "@/lib/storage";
import {
  applyPatternToWindow,
  buildStudySchedule,
  createDefaultStudyPlan,
  DAY_TYPES,
  DEFAULT_HORIZON_DAYS,
  defaultMinutesPerDayType,
  defaultPattern,
  getDayType,
  deleteStudyPlan,
  isPausedOn,
  loadStudyPlan,
  markPlanOpened,
  missedDaysNotice,
  pausePlanUntil,
  resumePlan,
  PLAN_WINDOW_DAYS,
  saveStudyPlan,
  setDayOverride,
  isValidCalendarDay,
  validateExamDate,
  type DayType,
  type StudyPlan,
} from "@/lib/studyPlan";
import { StudyCalendarExport } from "@/components/StudyCalendarExport";
import { useLand } from "@/state/LandContext";
import { useLocale } from "@/state/LocaleContext";
import { useProgress } from "@/state/ProgressContext";

export function dayTypeLabel(
  type: DayType,
  t: ReturnType<typeof useLocale>["t"],
): string {
  switch (type) {
    case "early":
      return t.planDayEarly;
    case "late":
      return t.planDayLate;
    case "night":
      return t.planDayNight;
    case "free":
      return t.planDayFree;
    case "none":
      return t.planDayNone;
  }
}

export function StudyPlanPage() {
  const { questions } = useLand();
  const { progress } = useProgress();
  const { locale, t } = useLocale();
  const kv = useMemo(() => browserKV(), []);
  const now = Date.now();
  const today = localDay(now);

  const [plan, setPlanState] = useState<StudyPlan>(
    () => loadStudyPlan(kv, now) ?? createDefaultStudyPlan(now),
  );
  const [examInput, setExamInput] = useState<string>(() => plan.examDate ?? "");
  const [examError, setExamError] = useState<"invalid" | "past" | null>(null);
  const [patternDraft, setPatternDraft] = useState<DayType[]>(() => [
    ...plan.pattern,
  ]);
  const [hasPlan, setHasPlan] = useState<boolean>(
    () => loadStudyPlan(kv, now) !== null,
  );
  const [missed] = useState(() => {
    const saved = loadStudyPlan(kv, now);
    return saved ? missedDaysNotice(saved, today) : null;
  });
  const [pauseInput, setPauseInput] = useState("");
  const [pauseError, setPauseError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => {
    const saved = loadStudyPlan(kv);
    if (saved && saved.lastOpenedDay !== today)
      saveStudyPlan(kv, markPlanOpened(saved, today));
  }, [kv, today]);

  function updatePlan(next: StudyPlan): void {
    setPlanState(next);
    saveStudyPlan(kv, markPlanOpened(next, today));
    setHasPlan(true);
    setDeleted(false);
  }

  function handlePause(): void {
    if (!isValidPauseDate(pauseInput, today)) {
      setPauseError(true);
      return;
    }
    setPauseError(false);
    updatePlan(pausePlanUntil(plan, pauseInput));
  }

  function handleDelete(): void {
    deleteStudyPlan(kv);
    setPlanState(createDefaultStudyPlan());
    setHasPlan(false);
    setConfirmDelete(false);
    setDeleted(true);
  }

  function handleExamDateChange(value: string): void {
    setExamInput(value);
    const result = validateExamDate(value, today);
    if (!result.ok) {
      setExamError(result.reason);
      return;
    }
    setExamError(null);
    updatePlan({
      ...plan,
      examDate: result.examDate,
      updatedAt: new Date().toISOString(),
    });
  }

  function handleMinutesChange(type: DayType, raw: string): void {
    const parsed = Number.parseInt(raw, 10);
    const minutes = Number.isNaN(parsed)
      ? 0
      : Math.min(480, Math.max(0, parsed));
    updatePlan({
      ...plan,
      minutesPerDayType: { ...plan.minutesPerDayType, [type]: minutes },
      updatedAt: new Date().toISOString(),
    });
  }

  function handleApplyPattern(): void {
    const next = applyPatternToWindow(
      plan,
      patternDraft,
      today,
      Date.now(),
      false,
    );
    updatePlan(next);
  }

  function handleResetDefaults(): void {
    const defPattern = defaultPattern();
    setPatternDraft(defPattern);
    const next = applyPatternToWindow(
      { ...plan, minutesPerDayType: defaultMinutesPerDayType() },
      defPattern,
      today,
      Date.now(),
      false,
    );
    updatePlan(next);
  }

  const windowDates = useMemo(() => {
    const list: string[] = [];
    for (let i = 0; i < PLAN_WINDOW_DAYS; i++) {
      list.push(addDays(today, i));
    }
    return list;
  }, [today]);

  const schedule = useMemo(
    () => buildStudySchedule(plan, questions, progress, now),
    [plan, questions, progress, now],
  );

  return (
    <div className="stack">
      <div className="stack" style={{ gap: 4 }}>
        <span className="eyebrow">{t.planEyebrow}</span>
        <h1>{t.planTitle}</h1>
        <p className="muted">{t.planIntro}</p>
      </div>

      {missed && (
        <p className="note" role="status" data-testid="plan-missed-notice">
          {missed.missedPlannedDays === 1
            ? t.planMissedNoticeOne
            : fill(t.planMissedNotice, { count: missed.missedPlannedDays })}
        </p>
      )}
      {deleted && (
        <p className="note" role="status" data-testid="plan-deleted">
          {t.planDeleted}
        </p>
      )}

      <section className="card stack" data-testid="plan-pause-section">
        {isPausedOn(plan, today) && plan.pausedUntil ? (
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <strong data-testid="plan-paused">
              {fill(t.planPausedUntil, {
                date: formatDueDate(plan.pausedUntil, locale),
              })}
            </strong>
            <button
              type="button"
              className="btn"
              data-testid="plan-resume"
              onClick={() => updatePlan(resumePlan(plan))}
            >
              {t.planResumeButton}
            </button>
          </div>
        ) : (
          <div
            className="row"
            style={{ gap: 8, flexWrap: "wrap", alignItems: "end" }}
          >
            <label className="stack" style={{ gap: 4 }}>
              <strong>{t.planPauseLabel}</strong>
              <input
                type="date"
                className="input"
                min={addDays(today, 1)}
                value={pauseInput}
                data-testid="plan-pause-date"
                onChange={(e) => setPauseInput(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn"
              data-testid="plan-pause"
              onClick={handlePause}
            >
              {t.planPauseButton}
            </button>
          </div>
        )}
        {pauseError && (
          <p role="alert" className="alert">
            {t.planPauseInvalid}
          </p>
        )}
        {hasPlan &&
          (confirmDelete ? (
            <div
              className="row"
              style={{ gap: 8, flexWrap: "wrap" }}
              role="group"
            >
              <span>{t.planDeleteConfirm}</span>
              <button
                type="button"
                className="btn"
                data-testid="plan-delete-yes"
                onClick={handleDelete}
              >
                {t.planDeleteYes}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setConfirmDelete(false)}
              >
                {t.planDeleteCancel}
              </button>
            </div>
          ) : (
            <div>
              <button
                type="button"
                className="btn"
                data-testid="plan-delete"
                onClick={() => setConfirmDelete(true)}
              >
                {t.planDeleteButton}
              </button>
            </div>
          ))}
        <p className="muted small">{t.planNoFailureNote}</p>
      </section>

      <section className="card stack" data-testid="plan-exam-section">
        <label className="stack" style={{ gap: 6 }}>
          <strong>{t.planExamDateLabel}</strong>
          <div className="row" style={{ gap: 8 }}>
            <input
              type="date"
              className="input"
              value={examInput}
              min={addDays(today, 1)}
              aria-invalid={examError !== null}
              data-testid="plan-exam-date"
              onChange={(e) => handleExamDateChange(e.target.value)}
            />
            {examInput && (
              <button
                type="button"
                className="btn"
                onClick={() => handleExamDateChange("")}
              >
                {t.planExamDateClear}
              </button>
            )}
          </div>
          <span className="muted small">{t.planExamDateHint}</span>
        </label>
        {examError && (
          <p role="alert" className="alert" data-testid="plan-exam-error">
            {examError === "past" ? t.planExamDatePast : t.planExamDateInvalid}
          </p>
        )}
      </section>

      <section className="card stack" data-testid="plan-minutes-section">
        <h2>{t.planMinutesHeading}</h2>
        <div
          className="grid"
          style={{
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          }}
        >
          {DAY_TYPES.map((type) => (
            <label key={type} className="stack" style={{ gap: 4 }}>
              <span className="small">{dayTypeLabel(type, t)}</span>
              <div className="row" style={{ gap: 6 }}>
                <input
                  type="number"
                  className="input"
                  min={0}
                  max={480}
                  step={5}
                  disabled={type === "none"}
                  value={type === "none" ? 0 : plan.minutesPerDayType[type]}
                  data-testid={`plan-min-${type}`}
                  onChange={(e) => handleMinutesChange(type, e.target.value)}
                />
                <span className="muted small">{t.planMinutesUnit}</span>
              </div>
            </label>
          ))}
        </div>
      </section>

      <section className="card stack" data-testid="plan-pattern-section">
        <h2>{t.planPatternHeading}</h2>
        <p className="muted small">{t.planPatternHint}</p>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          {patternDraft.map((type, idx) => (
            <label key={idx} className="stack" style={{ gap: 2 }}>
              <span className="muted small">#{idx + 1}</span>
              <select
                className="input"
                value={type}
                aria-label={`${t.planPatternHeading} #${idx + 1}`}
                onChange={(e) => {
                  const next = [...patternDraft];
                  next[idx] = e.target.value as DayType;
                  setPatternDraft(next);
                }}
              >
                {DAY_TYPES.map((opt) => (
                  <option key={opt} value={opt}>
                    {dayTypeLabel(opt, t)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn"
            disabled={patternDraft.length >= PLAN_WINDOW_DAYS}
            onClick={() => setPatternDraft([...patternDraft, "free"])}
          >
            {t.planPatternAddDay}
          </button>
          <button
            type="button"
            className="btn"
            disabled={patternDraft.length <= 1}
            onClick={() => setPatternDraft(patternDraft.slice(0, -1))}
          >
            {t.planPatternRemoveDay}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            data-testid="plan-apply-pattern"
            onClick={handleApplyPattern}
          >
            {t.planPatternApply}
          </button>
          <button type="button" className="btn" onClick={handleResetDefaults}>
            {t.planPatternReset}
          </button>
        </div>
      </section>

      <section className="card stack" data-testid="plan-days-section">
        <h2>{t.planDaysHeading}</h2>
        <p className="muted small">{t.planDaysHint}</p>
        <div
          className="grid"
          style={{
            gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
            gap: 8,
          }}
        >
          {windowDates.map((date) => {
            const current = getDayType(plan, date);
            const overridden = date in plan.overrides;
            return (
              <label
                key={date}
                className="stack"
                style={{
                  gap: 4,
                  padding: 8,
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                }}
              >
                <span
                  className="row"
                  style={{ gap: 6, justifyContent: "space-between" }}
                >
                  <strong className="small">
                    {formatDueDate(date, locale)}
                  </strong>
                  {overridden && (
                    <span className="badge badge--blue">
                      {t.planBadgeOverride}
                    </span>
                  )}
                </span>
                <select
                  className="input"
                  value={current}
                  data-testid={`plan-day-${date}`}
                  onChange={(e) =>
                    updatePlan(
                      setDayOverride(plan, date, e.target.value as DayType),
                    )
                  }
                >
                  {DAY_TYPES.map((opt) => (
                    <option key={opt} value={opt}>
                      {dayTypeLabel(opt, t)}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      </section>

      <StudyCalendarExport schedule={schedule} kv={kv} now={now} />

      <section className="card stack" data-testid="plan-schedule-section">
        <div className="row" style={{ gap: 8, alignItems: "center" }}>
          <h2>{t.planScheduleHeading}</h2>
          <span className="spacer" />
          <Link href="/" className="btn">
            {t.reviewBackHome}
          </Link>
        </div>
        <p className="muted small">
          {schedule.examDate
            ? fill(t.planHorizonExam, {
                date: formatDueDate(schedule.examDate, locale),
              })
            : fill(t.planHorizonDefault, { days: DEFAULT_HORIZON_DAYS })}
        </p>

        {schedule.remainingUnseen > 0 ? (
          <div className="alert" role="status" data-testid="plan-insufficient">
            <strong>{t.planInsufficientTitle}</strong>
            <p className="small" style={{ margin: "4px 0 0" }}>
              {fill(t.planInsufficientBody, {
                remaining: schedule.remainingUnseen,
                extra: schedule.suggestedExtraMinutesPerDay,
              })}
            </p>
          </div>
        ) : (
          <p className="note" data-testid="plan-covered">
            {fill(t.planAllCovered, { total: schedule.unseenTotal })}
          </p>
        )}

        <div style={{ overflowX: "auto" }}>
          <table
            className="table"
            style={{ width: "100%", borderCollapse: "collapse" }}
          >
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: "6px 8px" }}>
                  {t.planColDate}
                </th>
                <th style={{ textAlign: "left", padding: "6px 8px" }}>
                  {t.planColShift}
                </th>
                <th style={{ textAlign: "right", padding: "6px 8px" }}>
                  {t.planColMinutes}
                </th>
                <th style={{ textAlign: "right", padding: "6px 8px" }}>
                  {t.planColReviews}
                </th>
                <th style={{ textAlign: "right", padding: "6px 8px" }}>
                  {t.planColNew}
                </th>
                <th style={{ textAlign: "right", padding: "6px 8px" }}>
                  {t.planColTotal}
                </th>
              </tr>
            </thead>
            <tbody>
              {schedule.days.map((d) => (
                <tr
                  key={d.date}
                  style={{ borderTop: "1px solid var(--border)" }}
                >
                  <td style={{ padding: "6px 8px" }}>
                    {formatDueDate(d.date, locale)}{" "}
                    {d.isReviewOnlyDay && (
                      <span className="badge badge--green">
                        {t.planBadgeReviewOnly}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: "6px 8px" }}>
                    {dayTypeLabel(d.dayType, t)}
                  </td>
                  <td style={{ textAlign: "right", padding: "6px 8px" }}>
                    {d.minutes}
                  </td>
                  <td style={{ textAlign: "right", padding: "6px 8px" }}>
                    {d.reviewQuestions}
                  </td>
                  <td style={{ textAlign: "right", padding: "6px 8px" }}>
                    {d.newQuestions}
                  </td>
                  <td style={{ textAlign: "right", padding: "6px 8px" }}>
                    <strong>{d.totalQuestions}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small">{t.planSavedNote}</p>
      </section>
    </div>
  );
}

function isValidPauseDate(value: string, today: string): boolean {
  return isValidCalendarDay(value) && value > today;
}
