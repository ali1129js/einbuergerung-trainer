// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { saveLocale, STRINGS } from "@/lib/i18n";
import {
  loadMockHistory,
  MOCK_HISTORY_KEY,
  recordMockResult,
  entryFromMock,
} from "@/lib/mockHistory";
import { saveMock } from "@/lib/mockStore";
import { emptyProgress, recordAnswer, type Progress } from "@/lib/progress";
import { BY_ID, QUESTIONS, questionsForLand } from "@/lib/questions";
import {
  selectRevisionQuestions,
  type ArabicRevisionAid,
} from "@/lib/revisionSheet";
import { browserKV, saveProgress } from "@/lib/storage";
import { RevisionSheet } from "@/pages/RevisionSheet";
import { LandProvider, LAND_KEY } from "@/state/LandContext";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";
import { ThemeProvider } from "@/state/ThemeContext";

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  window.location.hash = "";
});

const t = STRINGS.en;
const ids = (root: ParentNode, attr = "data-question") =>
  Array.from(root.querySelectorAll("[" + attr + "]")).map((el) => el.getAttribute(attr));
const preview = () => {
  const el = document.querySelector<HTMLElement>(".revision-preview");
  if (!el) throw new Error("No revision preview");
  return el;
};

function wrong(progress: Progress, list: string[]): Progress {
  return list.reduce((p, id, i) => recordAnswer(p, id, false, 1000 + i), progress);
}

function mock(missed: string[], finishedAt: number, land: "Brandenburg" | "Berlin" = "Brandenburg") {
  const stateQuestion = land === "Berlin" ? "BE1" : "BB1";
  const list = Array.from({ length: 32 }, (_, i) => "G" + (i + 1));
  list.push(stateQuestion);
  for (const id of missed) {
    if (!list.includes(id)) throw new Error("Not in test: " + id);
  }
  const answers: Record<string, number> = {};
  for (const id of list) answers[id] = BY_ID.get(id)!.answerIndex;
  for (const id of missed) answers[id] = (BY_ID.get(id)!.answerIndex + 1) % 4;
  return { ids: list, answers, startedAt: finishedAt - 100, finishedAt, current: 0 };
}

function open(lang: "de" | "en" = "en") {
  saveLocale(browserKV(), lang);
  window.location.hash = "#/progress/revision";
  render(<App />);
}

function source(value: string) {
  fireEvent.change(screen.getByRole("combobox", { name: t.revisionSource }), {
    target: { value },
  });
}

describe("EINB-40 revision sheet", () => {
  it("opens from the Progress page in German and shows an empty state", () => {
    saveLocale(browserKV(), "de");
    window.location.hash = "#/progress";
    render(<App />);
    fireEvent.click(screen.getByRole("link", { name: "Lernblatt drucken" }));
    const button = screen.getByRole("button", { name: "Lernblatt drucken" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByText(STRINGS.de.revisionEmpty)).toBeTruthy();
    expect(document.querySelector(".revision-sheet")).toBeNull();

    fireEvent.change(screen.getByRole("combobox", { name: STRINGS.de.revisionSource }), {
      target: { value: "topic" },
    });
    expect((screen.getByRole("button", { name: "Lernblatt drucken" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("selects weak questions and prints questions before a separate answer section", () => {
    let progress = wrong(emptyProgress(), ["G1", "G2", "G21", "BB1", "BE1"]);
    progress = recordAnswer(progress, "G2", true, 2000);
    progress = recordAnswer(progress, "G2", true, 2001);
    saveProgress(browserKV(), progress);
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    open();

    expect(new Set(ids(preview()))).toEqual(new Set(["G1", "G21", "BB1"]));
    const questions = preview().querySelector<HTMLElement>('[data-section="questions"]')!;
    const answers = preview().querySelector<HTMLElement>('[data-section="answers"]')!;
    expect(ids(answers, "data-answer")).toEqual(ids(questions));
    expect(questions.compareDocumentPosition(answers) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const q = BY_ID.get("G1")!;
    const item = questions.querySelector<HTMLElement>('[data-question="G1"]')!;
    expect(item.textContent).toContain("Frage 1: " + q.question);
    expect(Array.from(item.querySelectorAll("li")).map((li) => li.textContent)).toEqual([
      "A) " + q.options[0],
      "B) " + q.options[1],
      "C) " + q.options[2],
      "D) " + q.options[3],
    ]);
    expect(questions.textContent).not.toContain(q.explanation!.why);
    expect(questions.querySelector('[data-question="G21"] img')?.getAttribute("src")).toContain("img/G21.png");
    expect(answers.querySelector('[data-answer="G1"]')?.textContent).toContain("D) " + q.options[3]);
    expect(preview().querySelector(".revision-explanation")).toBeNull();

    fireEvent.click(screen.getByRole("checkbox", { name: t.revisionInclude }));
    expect(preview().querySelector('[data-answer="G1"]')?.textContent).toContain(q.explanation!.why);
    expect(preview().textContent).toContain("State: Brandenburg");
    expect(preview().textContent).toContain(t.revisionDisclaimer);

    fireEvent.click(screen.getByRole("button", { name: t.revisionPrint }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".revision-print-root")?.parentElement).toBe(document.body);
  });

  it("selects distinct questions missed in the last three mock tests of the chosen state", () => {
    const kv = browserKV();
    recordMockResult(kv, "Brandenburg", mock(["G1"], 1000));
    recordMockResult(kv, "Brandenburg", mock(["G2", "G3"], 2000));
    recordMockResult(kv, "Brandenburg", mock(["G3"], 3000));
    recordMockResult(kv, "Brandenburg", mock(["G4", "BB1"], 4000));
    recordMockResult(kv, "Berlin", mock(["G5", "BE1"], 5000, "Berlin"));
    open();
    source("mock");
    expect(ids(preview())).toEqual(["G4", "BB1", "G3", "G2"]);

    cleanup();
    localStorage.setItem(LAND_KEY, "Berlin");
    open();
    source("mock");
    expect(ids(preview())).toEqual(["G5", "BE1"]);
    expect(preview().textContent).toContain("State: Berlin");
    expect(preview().textContent).not.toContain("Brandenburg 1");
  });

  it("recovers missed questions from the currently saved older mock test and reports unknown older tests", () => {
    const kv = browserKV();
    const saved = mock(["G7"], 2000);
    saveMock(kv, saved);
    const older = entryFromMock("Brandenburg", mock(["G1"], 1000))!;
    const current = entryFromMock("Brandenburg", saved)!;
    delete older.missedQuestionIds;
    delete current.missedQuestionIds;
    kv.setItem(
      MOCK_HISTORY_KEY,
      JSON.stringify({
        version: 1,
        entries: [older, current],
        migrated: [older.id, current.id],
      }),
    );
    const history = loadMockHistory(kv);
    expect(history).toHaveLength(2);
    expect(history[0]?.missedQuestionIds).toBeUndefined();
    expect(history[1]?.missedQuestionIds).toEqual(["G7"]);
    expect(loadMockHistory(kv)).toEqual(history);

    open();
    source("mock");
    expect(ids(preview())).toEqual(["G7"]);
    expect(screen.getByText(t.revisionOld)).toBeTruthy();
  });

  it("selects a topic and applies limits of 20, 50 and all", () => {
    open();
    source("topic");
    fireEvent.change(screen.getByRole("combobox", { name: t.revisionTopicLabel }), {
      target: { value: "Europa" },
    });
    const europe = QUESTIONS.filter((q) => q.topic === "Europa");
    expect(ids(preview())).toEqual(europe.slice(0, 20).map((q) => q.id));

    fireEvent.change(screen.getByRole("combobox", { name: t.revisionTopicLabel }), {
      target: { value: "Politik/Demokratie" },
    });
    const politics = QUESTIONS.filter((q) => q.topic === "Politik/Demokratie");
    expect(politics.length).toBeGreaterThan(50);
    expect(ids(preview())).toHaveLength(20);
    const limit = screen.getByRole("combobox", { name: t.revisionLimit });
    fireEvent.change(limit, { target: { value: "50" } });
    expect(ids(preview())).toHaveLength(50);
    fireEvent.change(limit, { target: { value: "all" } });
    expect(ids(preview())).toEqual(politics.map((q) => q.id));

    fireEvent.change(screen.getByRole("combobox", { name: t.revisionTopicLabel }), {
      target: { value: "Bundesländer" },
    });
    const state = ids(preview());
    expect(state).toContain("BB1");
    expect(state.some((id) => id?.startsWith("BE"))).toBe(false);
  });

  it("filters out the other state's questions even when mixed question data is supplied", () => {
    const progress = wrong(emptyProgress(), ["BB1", "BE1"]);
    const result = selectRevisionQuestions(
      [...QUESTIONS, ...questionsForLand("Berlin").filter((q) => q.section === "state")],
      "Berlin",
      progress,
      [],
      { source: "weak", topic: "Europa", limit: "all" },
    );
    expect(result.questions.map((q) => q.id)).toEqual(["BE1"]);
  });

  it("includes Arabic explanations only when the aid is available and enabled", () => {
    saveProgress(browserKV(), wrong(emptyProgress(), ["G1"]));
    open();
    expect(screen.queryByRole("checkbox", { name: t.revisionIncludeArabic })).toBeNull();
    expect(document.querySelector('[lang="ar"]')).toBeNull();
    cleanup();

    const show = (aid: ArabicRevisionAid) =>
      render(
        <LandProvider>
          <LocaleProvider>
            <ThemeProvider>
              <ProgressProvider>
                <RevisionSheet arabicAid={aid} />
              </ProgressProvider>
            </ThemeProvider>
          </LocaleProvider>
        </LandProvider>,
      );
    show({ enabled: false, explanations: { G1: "شرح تجريبي" } });
    expect(document.querySelector('[lang="ar"]')).toBeNull();
    cleanup();

    show({ enabled: true, explanations: { G1: "شرح تجريبي" } });
    const arabic = preview().querySelector<HTMLElement>('[lang="ar"]')!;
    expect(arabic.getAttribute("dir")).toBe("rtl");
    expect(arabic.textContent).toContain("شرح تجريبي");
    expect(within(preview().querySelector<HTMLElement>('[data-section="questions"]')!).queryByText("شرح تجريبي")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: t.revisionIncludeArabic }));
    expect(document.querySelector('[lang="ar"]')).toBeNull();
  });

  it("uses black on white print styles, keeps questions together and hides navigation", () => {
    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    const print = css.slice(css.lastIndexOf("@media print"));
    expect(print).toContain("body:has(.revision-print-root) > *:not(.revision-print-root)");
    expect(print).toContain("color: #000 !important");
    expect(print).toContain("background: #fff !important");
    expect(print).toContain("break-inside: avoid");
    expect(print).toContain("break-before: page");
  });
});
