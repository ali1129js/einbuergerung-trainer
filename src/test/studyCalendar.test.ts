// @vitest-environment jsdom
import { createElement, type ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyProgress } from "@/lib/progress";
import { memoryKV } from "@/lib/storage";
import {
  buildStudyCalendar,
  CALENDAR_KEY,
  defaultCalendarOptions,
  escapeCalendarText,
  foldCalendarLine,
  loadCalendarOptions,
  saveCalendarOptions,
  type CalendarOptions,
} from "@/lib/studyCalendar";
import {
  buildStudySchedule,
  createDefaultStudyPlan,
  type DayType,
  type StudyPlan,
} from "@/lib/studyPlan";
import { StudyCalendarExport } from "@/components/StudyCalendarExport";
import { LandProvider } from "@/state/LandContext";
import { LocaleProvider } from "@/state/LocaleContext";
import { LocaleSchema, LOCALE_KEY } from "@/lib/i18n";

const NOW = Date.parse("2027-03-27T10:00:00Z");
const LF = String.fromCharCode(10);
const CRLF = String.fromCharCode(13) + LF;
const B = String.fromCharCode(92);

function plan(overrides: Record<string, DayType> = {}): StudyPlan {
  const base = createDefaultStudyPlan(NOW);
  return {
    ...base,
    pattern: ["early"],
    days: {},
    overrides,
  };
}

function schedule(p = plan(), now = NOW) {
  return buildStudySchedule(p, [{ id: "q-1" }, { id: "q-2" }], emptyProgress(), now);
}

function unfold(content: string): string {
  return content.split(CRLF + " ").join("");
}

function events(content: string): Record<string, string>[] {
  return unfold(content)
    .split("BEGIN:VEVENT" + CRLF)
    .slice(1)
    .map((block) => {
      const result: Record<string, string> = {};
      for (const line of block.split("END:VEVENT")[0]!.split(CRLF)) {
        const colon = line.indexOf(":");
        if (colon > 0) result[line.slice(0, colon)] = line.slice(colon + 1);
      }
      return result;
    });
}

function exported(
  p = plan(),
  options: CalendarOptions = defaultCalendarOptions(),
  now = NOW,
) {
  const result = buildStudyCalendar(schedule(p, now), options, "de", now);
  if (!result) throw new Error("Expected calendar events");
  return result;
}

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("EINB-39 study calendar", () => {
  it("creates one event per upcoming study day and skips days without study", () => {
    const p = plan({
      "2027-03-27": "early",
      "2027-03-28": "none",
      "2027-03-29": "late",
      "2027-03-30": "night",
      "2027-03-31": "free",
    });
    p.minutesPerDayType = { ...p.minutesPerDayType, night: 0 };
    const result = exported(p);
    const list = events(result.content);
    expect(list).toHaveLength(12);
    expect(result.eventCount).toBe(12);
    const uids = list.map((e) => e.UID);
    expect(uids).not.toContain("einb-study-2027-03-28@einbuergerung-trainer.vercel.app");
    expect(uids).not.toContain("einb-study-2027-03-30@einbuergerung-trainer.vercel.app");
    expect(list[0]?.["DTSTART;TZID=Europe/Berlin"]).toBe("20270327T180000");
    expect(list[0]?.DURATION).toBe("PT20M");
    expect(list[0]?.URL).toBe("https://einbuergerung-trainer.vercel.app/#/plan");
    expect(list[0]?.DESCRIPTION).toContain("https://einbuergerung-trainer.vercel.app/#/plan");

    const paused = exported({ ...p, pausedUntil: "2027-04-01" });
    expect(events(paused.content)).toHaveLength(9);

    const stale = schedule(p);
    const later = buildStudyCalendar(
      stale,
      defaultCalendarOptions(),
      "en",
      Date.parse("2027-04-08T10:00:00Z"),
    );
    expect(events(later!.content)).toHaveLength(2);
  });

  it("uses the chosen time and planned duration for each shift type", () => {
    const p = plan({
      "2027-03-27": "early",
      "2027-03-28": "late",
      "2027-03-29": "night",
      "2027-03-30": "free",
    });
    const options = defaultCalendarOptions();
    options.times = { early: "17:15", late: "08:30", night: "15:45", free: "11:05" };
    const list = events(exported(p, options).content).slice(0, 4);
    expect(list.map((e) => e["DTSTART;TZID=Europe/Berlin"])).toEqual([
      "20270327T171500",
      "20270328T083000",
      "20270329T154500",
      "20270330T110500",
    ]);
    expect(list.map((e) => e.DURATION)).toEqual(["PT20M", "PT20M", "PT10M", "PT45M"]);
  });

  it("adds the exam separately as an optional all-day event", () => {
    const p = { ...plan(), examDate: "2027-03-30" };
    expect(events(exported(p).content)).toHaveLength(3);
    const list = events(
      exported(p, { ...defaultCalendarOptions(), includeExam: true }).content,
    );
    expect(list).toHaveLength(4);
    expect(list[3]).toMatchObject({
      UID: "einb-exam@einbuergerung-trainer.vercel.app",
      "DTSTART;VALUE=DATE": "20270330",
      "DTEND;VALUE=DATE": "20270331",
      SUMMARY: "Einbürgerungstest",
    });
    expect(list.slice(0, 3).some((e) => e.UID?.includes("2027-03-30"))).toBe(false);
  });

  it("keeps Berlin wall times across both daylight saving changes", () => {
    const spring = exported();
    expect(spring.content).toContain("TZID:Europe/Berlin");
    expect(spring.content).toContain("RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU");
    expect(spring.content).toContain("RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU");
    const starts = events(spring.content).map((e) => e["DTSTART;TZID=Europe/Berlin"]);
    expect(starts.slice(0, 3)).toEqual([
      "20270327T180000",
      "20270328T180000",
      "20270329T180000",
    ]);

    const gapOptions = defaultCalendarOptions();
    gapOptions.times.early = "02:30";
    expect(
      events(exported(plan(), gapOptions).content)
        .slice(0, 2)
        .map((e) => e["DTSTART;TZID=Europe/Berlin"]),
    ).toEqual(["20270327T023000", "20270328T033000"]);

    const autumnNow = Date.parse("2027-10-30T10:00:00Z");
    const autumn = events(
      buildStudyCalendar(
        schedule(createDefaultStudyPlan(autumnNow), autumnNow),
        { ...defaultCalendarOptions(), times: { early: "02:30", late: "02:30", night: "02:30", free: "02:30" } },
        "en",
        autumnNow,
      )!.content,
    );
    expect(autumn.slice(0, 2).map((e) => e["DTSTART;TZID=Europe/Berlin"])).toEqual([
      "20271030T023000",
      "20271031T023000",
    ]);
  });

  it("keeps event ids stable when times or durations change", () => {
    const first = events(exported().content);
    const p = plan({ "2027-03-28": "none" });
    p.minutesPerDayType = { ...p.minutesPerDayType, early: 60 };
    const options = defaultCalendarOptions();
    options.times.early = "20:00";
    const second = events(exported(p, options, NOW + 60_000).content);
    const firstIds = new Set(first.map((e) => e.UID));
    for (const event of second) expect(firstIds.has(event.UID)).toBe(true);
    expect(new Set(second.map((e) => e.UID)).size).toBe(second.length);
    expect(second[0]?.UID).toBe("einb-study-2027-03-27@einbuergerung-trainer.vercel.app");
    expect(Number(second[0]?.SEQUENCE)).toBeGreaterThan(Number(first[0]?.SEQUENCE));
  });

  it("escapes calendar text and folds long UTF-8 lines", () => {
    const input = "A, B; C" + B + "D" + LF + "E" + CRLF + "F";
    expect(escapeCalendarText(input)).toBe(
      "A" + B + ", B" + B + "; C" + B + B + "D" + B + "nE" + B + "nF",
    );
    const content = exported().content;
    expect(events(content)[0]?.DESCRIPTION).toContain(
      "20 Min." + B + "; Frühschicht" + B + ", ",
    );
    const long = "DESCRIPTION:" + "ä".repeat(100);
    const folded = foldCalendarLine(long);
    expect(unfold(folded)).toBe(long);
    for (const line of (content + folded).split(CRLF)) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(content.endsWith(CRLF)).toBe(true);
  });

  it("returns no calendar for an empty plan or invalid times", () => {
    const p = plan();
    p.pattern = ["none"];
    expect(buildStudyCalendar(schedule(p), defaultCalendarOptions(), "en", NOW)).toBeNull();

    const withExam = { ...p, examDate: "2027-03-30" };
    expect(
      buildStudyCalendar(schedule(withExam), defaultCalendarOptions(), "en", NOW),
    ).toBeNull();
    expect(
      buildStudyCalendar(
        schedule(withExam),
        { ...defaultCalendarOptions(), includeExam: true },
        "en",
        NOW,
      )?.eventCount,
    ).toBe(1);

    const invalid = defaultCalendarOptions();
    invalid.times.early = "";
    expect(buildStudyCalendar(schedule(), invalid, "en", NOW)).toBeNull();
  });

  it("saves calendar preferences separately from the study plan", () => {
    const kv = memoryKV({ existing: "keep" });
    expect(loadCalendarOptions(kv)).toEqual(defaultCalendarOptions());
    const options = defaultCalendarOptions();
    options.times.night = "12:00";
    expect(saveCalendarOptions(kv, options)).toBe(true);
    expect(loadCalendarOptions(kv)).toEqual(options);
    expect(kv.data.existing).toBe("keep");
    kv.setItem(CALENDAR_KEY, "broken");
    expect(loadCalendarOptions(kv)).toEqual(defaultCalendarOptions());
  });

  it("downloads the calendar from the German interface without network requests", async () => {
    localStorage.setItem(LOCALE_KEY, JSON.stringify(LocaleSchema.parse("de")));
    const blobs: Blob[] = [];
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn((blob: Blob) => {
        blobs.push(blob);
        return "blob:calendar";
      }),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const kv = memoryKV();
    const renderExport = (p: StudyPlan) =>
      render(
        wrap(
          createElement(StudyCalendarExport, {
            schedule: schedule(p),
            kv,
            now: NOW,
          }),
        ),
      );

    renderExport({ ...plan(), examDate: "2027-03-30" });
    expect(screen.getByText(/Duplikate/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Startzeit: Frühschicht"), {
      target: { value: "19:20" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "In Kalender exportieren" }));
    expect(downloads).toEqual(["einb-lernplan.ics"]);
    const text = unfold(
      await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blobs[0]!);
      }),
    );
    expect(text).toContain("DTSTART;TZID=Europe/Berlin:20270327T192000");
    expect(text).toContain("DTSTART;VALUE=DATE:20270330");
    expect(loadCalendarOptions(kv).times.early).toBe("19:20");
    expect(fetchMock).not.toHaveBeenCalled();

    cleanup();
    const empty = plan();
    empty.pattern = ["none"];
    render(
      wrap(
        createElement(StudyCalendarExport, {
          schedule: schedule(empty),
          kv: memoryKV(),
          now: NOW,
        }),
      ),
    );
    const button = screen.getByRole("button", {
      name: "In Kalender exportieren",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByText(/keine kommenden Lerntage/)).toBeTruthy();
  });
});

function wrap(children: ReactNode) {
  return createElement(
    LandProvider,
    null,
    createElement(LocaleProvider, null, children),
  );
}
