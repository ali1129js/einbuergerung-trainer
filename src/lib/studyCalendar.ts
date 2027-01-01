import { z } from "zod";
import defaults from "../../data/study-calendar-defaults.json";
import { fill, STRINGS, type Locale } from "./i18n";
import type { KV } from "./storage";
import type { PlannedDay, StudyPlanSchedule } from "./studyPlan";

export const CALENDAR_KEY = "einb-trainer.study-calendar.v1";
export const CALENDAR_DAY_TYPES = ["early", "late", "night", "free"] as const;
export type CalendarDayType = (typeof CALENDAR_DAY_TYPES)[number];

const TimeSchema = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/);

export const CalendarOptionsSchema = z.object({
  version: z.literal(1),
  times: z.object({
    early: TimeSchema,
    late: TimeSchema,
    night: TimeSchema,
    free: TimeSchema,
  }),
  includeExam: z.boolean(),
});
export type CalendarOptions = z.infer<typeof CalendarOptionsSchema>;

export function defaultCalendarOptions(): CalendarOptions {
  return {
    version: 1,
    times: { ...defaults.times },
    includeExam: false,
  };
}

export function loadCalendarOptions(kv: KV): CalendarOptions {
  try {
    const raw = kv.getItem(CALENDAR_KEY);
    if (!raw) return defaultCalendarOptions();
    const parsed = CalendarOptionsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : defaultCalendarOptions();
  } catch {
    return defaultCalendarOptions();
  }
}

export function saveCalendarOptions(kv: KV, options: CalendarOptions): boolean {
  const parsed = CalendarOptionsSchema.safeParse(options);
  if (!parsed.success) return false;
  try {
    kv.setItem(CALENDAR_KEY, JSON.stringify(parsed.data));
    return true;
  } catch {
    return false;
  }
}

const CR = String.fromCharCode(13);
const LF = String.fromCharCode(10);
const CRLF = CR + LF;
const BACKSLASH = String.fromCharCode(92);

/** RFC 5545 TEXT escaping. */
export function escapeCalendarText(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (c === BACKSLASH) out += BACKSLASH + BACKSLASH;
    else if (c === CR || c === LF) {
      if (c === CR && text.charAt(i + 1) === LF) i++;
      out += BACKSLASH + "n";
    } else if (c === ";" || c === ",") out += BACKSLASH + c;
    else out += c;
  }
  return out;
}

/** Fold content lines at 75 UTF-8 octets without splitting a character. */
export function foldCalendarLine(line: string): string {
  const encoder = new TextEncoder();
  let out = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      out += CRLF + " ";
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
}

const berlinFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: defaults.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function berlinParts(ms: number): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of berlinFormat.formatToParts(new Date(ms))) {
    result[part.type] = part.value;
  }
  return result;
}

export function berlinDay(now: number): string {
  const p = berlinParts(now);
  return String(p.year) + "-" + String(p.month) + "-" + String(p.day);
}

function berlinLocal(ms: number): string {
  const p = berlinParts(ms);
  return "" + p.year + p.month + p.day + "T" + p.hour + p.minute + p.second;
}

/**
 * Convert a Europe/Berlin wall clock time to an instant.
 * A time skipped in spring moves forward by one hour.
 * A time repeated in autumn uses its first occurrence.
 */
export function berlinInstant(day: string, time: string): number {
  const desired = Date.parse(day + "T" + time + ":00Z");
  if (Number.isNaN(desired)) throw new Error("Invalid calendar date or time");
  const wanted = day.split("-").join("") + "T" + time.split(":").join("") + "00";
  const candidates = [2, 1].map((offset) => desired - offset * 3_600_000);
  const match = candidates.find((candidate) => berlinLocal(candidate) === wanted);
  return match ?? desired - 3_600_000;
}

function utcStamp(ms: number): string {
  return new Date(ms)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/[.][0-9]{3}Z$/, "Z");
}

function nextDay(day: string): string {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function shiftLabel(type: CalendarDayType, locale: Locale): string {
  const t = STRINGS[locale];
  switch (type) {
    case "early":
      return t.planDayEarly;
    case "late":
      return t.planDayLate;
    case "night":
      return t.planDayNight;
    case "free":
      return t.planDayFree;
  }
}

function isStudyDay(
  day: PlannedDay,
  today: string,
  examDate: string | null,
): day is PlannedDay & { dayType: CalendarDayType } {
  return (
    day.date >= today &&
    day.date !== examDate &&
    day.dayType !== "none" &&
    day.minutes > 0
  );
}

export interface CalendarExport {
  content: string;
  eventCount: number;
}

/** Generate an iCalendar file locally. Returns null when there is nothing to export. */
export function buildStudyCalendar(
  schedule: StudyPlanSchedule,
  options: CalendarOptions,
  locale: Locale,
  now = Date.now(),
): CalendarExport | null {
  if (!CalendarOptionsSchema.safeParse(options).success) return null;
  const t = STRINGS[locale];
  const today = berlinDay(now) > schedule.today ? berlinDay(now) : schedule.today;
  const stamp = utcStamp(now);
  const sequence = Math.max(0, Math.floor(now / 1000));
  const events: string[][] = [];
  const url = defaults.trainerUrl;

  const common = (uid: string): string[] => [
    "BEGIN:VEVENT",
    "UID:" + uid,
    "DTSTAMP:" + stamp,
    "LAST-MODIFIED:" + stamp,
    "SEQUENCE:" + sequence,
  ];

  for (const day of schedule.days) {
    if (!isStudyDay(day, today, schedule.examDate)) continue;
    const start = berlinInstant(day.date, options.times[day.dayType]);
    const description = [
      fill(t.calendarDescription, {
        minutes: day.minutes,
        shift: shiftLabel(day.dayType, locale),
        questions: day.totalQuestions,
      }),
      t.calendarOpenTrainer + ": " + url,
    ].join(LF);
    events.push([
      ...common("einb-study-" + day.date + "@einbuergerung-trainer.vercel.app"),
      "DTSTART;TZID=" + defaults.timeZone + ":" + berlinLocal(start),
      "DURATION:PT" + day.minutes + "M",
      "SUMMARY:" +
        escapeCalendarText(
          day.isReviewOnlyDay ? t.calendarReviewTitle : t.calendarStudyTitle,
        ),
      "DESCRIPTION:" + escapeCalendarText(description),
      "URL:" + url,
      "STATUS:CONFIRMED",
      "END:VEVENT",
    ]);
  }

  if (options.includeExam && schedule.examDate && schedule.examDate >= today) {
    events.push([
      ...common("einb-exam@einbuergerung-trainer.vercel.app"),
      "DTSTART;VALUE=DATE:" + schedule.examDate.split("-").join(""),
      "DTEND;VALUE=DATE:" + nextDay(schedule.examDate).split("-").join(""),
      "SUMMARY:" + escapeCalendarText(t.calendarExamTitle),
      "DESCRIPTION:" +
        escapeCalendarText(t.calendarOpenTrainer + ": " + url),
      "URL:" + url,
      "TRANSP:TRANSPARENT",
      "STATUS:CONFIRMED",
      "END:VEVENT",
    ]);
  }

  if (events.length === 0) return null;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Einbuergerung Trainer//Study Plan//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-TIMEZONE:" + defaults.timeZone,
    "BEGIN:VTIMEZONE",
    "TZID:" + defaults.timeZone,
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19960331T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19961027T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
    ...events.flat(),
    "END:VCALENDAR",
  ];
  return {
    content: lines.map(foldCalendarLine).join(CRLF) + CRLF,
    eventCount: events.length,
  };
}

export function downloadStudyCalendar(calendar: CalendarExport): void {
  const blob = new Blob([calendar.content], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "einb-lernplan.ics";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
