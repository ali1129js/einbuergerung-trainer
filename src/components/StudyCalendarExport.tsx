import { useId, useMemo, useState } from "react";
import { fill } from "@/lib/i18n";
import { formatDueDate } from "@/lib/schedule";
import type { KV } from "@/lib/storage";
import {
  buildStudyCalendar,
  CALENDAR_DAY_TYPES,
  CalendarOptionsSchema,
  downloadStudyCalendar,
  loadCalendarOptions,
  saveCalendarOptions,
  type CalendarOptions,
} from "@/lib/studyCalendar";
import type { StudyPlanSchedule } from "@/lib/studyPlan";
import { useLocale } from "@/state/LocaleContext";

export function StudyCalendarExport({
  schedule,
  kv,
  now,
}: {
  schedule: StudyPlanSchedule;
  kv: KV;
  now: number;
}) {
  const { locale, t } = useLocale();
  const uid = useId();
  const [options, setOptions] = useState<CalendarOptions>(() =>
    loadCalendarOptions(kv),
  );
  const [message, setMessage] = useState<"downloaded" | "failed" | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const calendar = useMemo(
    () => buildStudyCalendar(schedule, options, locale, now),
    [schedule, options, locale, now],
  );
  const valid = CalendarOptionsSchema.safeParse(options).success;
  const labels = {
    early: t.planDayEarly,
    late: t.planDayLate,
    night: t.planDayNight,
    free: t.planDayFree,
  };

  function change(next: CalendarOptions) {
    setOptions(next);
    setMessage(null);
    if (CalendarOptionsSchema.safeParse(next).success)
      setSaveFailed(!saveCalendarOptions(kv, next));
  }

  function download() {
    if (!calendar) return;
    try {
      downloadStudyCalendar(calendar);
      setMessage("downloaded");
    } catch {
      setMessage("failed");
    }
  }

  return (
    <section
      className="card stack"
      aria-labelledby={uid + "-heading"}
      data-testid="plan-calendar-section"
    >
      <h2 id={uid + "-heading"}>{t.calendarHeading}</h2>
      <p className="muted small">{t.calendarIntro}</p>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 12,
        }}
      >
        {CALENDAR_DAY_TYPES.map((type) => (
          <label key={type} className="stack" style={{ gap: 4 }}>
            <strong>
              {t.calendarTime}: {labels[type]}
            </strong>
            <input
              type="time"
              className="input"
              required
              value={options.times[type]}
              aria-invalid={!CalendarOptionsSchema.shape.times.shape[type].safeParse(options.times[type]).success}
              onChange={(e) =>
                change({
                  ...options,
                  times: { ...options.times, [type]: e.target.value },
                })
              }
            />
          </label>
        ))}
      </div>
      {schedule.examDate && (
        <label className="row" style={{ gap: 8, alignItems: "center" }}>
          <input
            type="checkbox"
            checked={options.includeExam}
            onChange={(e) =>
              change({ ...options, includeExam: e.target.checked })
            }
          />
          <span>
            {t.calendarIncludeExam} ({formatDueDate(schedule.examDate, locale)})
          </span>
        </label>
      )}
      <p className="muted small" id={uid + "-info"}>
        {t.calendarInfo}
      </p>
      <p className="muted small">
        {t.calendarRemoved} {t.calendarDst}
      </p>
      <p className="small" id={uid + "-status"}>
        {!valid
          ? t.calendarInvalid
          : calendar
            ? fill(t.calendarCount, { count: calendar.eventCount })
            : t.calendarEmpty}
      </p>
      <div>
        <button
          type="button"
          className="btn"
          disabled={!calendar}
          aria-describedby={uid + "-status " + uid + "-info"}
          onClick={download}
        >
          {t.calendarExport}
        </button>
      </div>
      <div role="status">
        {message === "downloaded" && (
          <p className="small">{t.calendarDownloaded}</p>
        )}
        {message === "failed" && (
          <p className="alert">{t.calendarFailed}</p>
        )}
        {saveFailed && <p className="alert">{t.calendarNotSaved}</p>}
      </div>
    </section>
  );
}
