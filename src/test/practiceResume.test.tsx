// @vitest-environment jsdom
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { serializeProgressBackup } from "@/lib/backup";
import { fill, LOCALE_KEY, practiceSetTitle, STRINGS, type Locale } from "@/lib/i18n";
import { loadPracticeSession, practiceSessionKey, savePracticeSession } from "@/lib/practiceSession";
import { emptyProgress, recordAnswer } from "@/lib/progress";
import { BY_ID, QUESTIONS, questionsForLand } from "@/lib/questions";
import { PROGRESS_KEY } from "@/lib/storage";
import type { Land } from "@/schema";
import { LAND_KEY } from "@/state/LandContext";

window.scrollTo = () => {};

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

function open(path: string, opts: { land?: Land; locale?: Locale } = {}) {
  if (opts.land) localStorage.setItem(LAND_KEY, opts.land);
  if (opts.locale) localStorage.setItem(LOCALE_KEY, JSON.stringify(opts.locale));
  window.history.replaceState(null, "", "/#" + path);
  return render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

function seed(land: Land, setKey: string, order: string[], position = 0, answers: Record<string, number> = {}) {
  savePracticeSession(land, { version: 1, setKey, order, position, answers });
}

function currentQuestion() {
  const id = document.querySelector("article.card")?.getAttribute("aria-label")?.match(/(?:G|BB|BE)\d+$/)?.[0];
  const q = id ? BY_ID.get(id) : undefined;
  if (!q) throw new Error("No current question");
  return q;
}

function clickButton(name: string | RegExp) {
  fireEvent.click(screen.getByRole("button", { name }));
}

function answerCurrent() {
  const q = currentQuestion();
  const article = screen.getByRole("article");
  fireEvent.click(article.querySelectorAll<HTMLButtonElement>(".option")[q.answerIndex]!);
  return q;
}

function progressEntries() {
  const raw = localStorage.getItem(PROGRESS_KEY);
  return raw ? (JSON.parse(raw).entries as ReturnType<typeof emptyProgress>["entries"]) : {};
}

function chooseLand(land: Land) {
  fireEvent.change(screen.getByRole("combobox", { name: "State" }), { target: { value: land } });
}

const t = STRINGS.en;
const title = (key: string) => practiceSetTitle(key, t, key);

describe("resume an interrupted practice session (EINB-36)", () => {
  it("restores question order, position and answers after reload without recording answers again", async () => {
    open("/practice/all", { land: "Brandenburg", locale: "en" });
    const first = answerCurrent();
    clickButton(t.next);
    const second = answerCurrent();
    const before = loadPracticeSession("Brandenburg")!;
    expect(before.setKey).toBe("all");
    expect(before.position).toBe(1);
    expect(before.answers).toEqual({ [first.id]: first.answerIndex, [second.id]: second.answerIndex });
    const savedProgress = localStorage.getItem(PROGRESS_KEY);
    cleanup();

    // Reloading the practice page itself restores the same question.
    open("/practice/all");
    expect(currentQuestion().id).toBe(second.id);
    expect(loadPracticeSession("Brandenburg")).toEqual(before);
    expect(screen.getByRole("article").querySelectorAll(".option")[second.answerIndex]!.getAttribute("aria-pressed")).toBe("true");
    answerCurrent();
    expect(localStorage.getItem(PROGRESS_KEY)).toBe(savedProgress);
    cleanup();

    open("/");
    const homeCard = screen.getByTestId("resume-practice");
    expect(within(homeCard).getByText(t.practiceSetAll)).toBeTruthy();
    expect(within(homeCard).getByText(fill(t.practiceProgress, { pos: 2, total: before.order.length, right: 2, done: 2 }))).toBeTruthy();
    fireEvent.click(within(homeCard).getByRole("link", { name: "Resume practice" }));
    await waitFor(() => expect(currentQuestion().id).toBe(second.id));

    fireEvent.click(screen.getByRole("link", { name: "← " + t.backToTopics }));
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: t.practiceTitle })).toBeTruthy());
    const indexCard = screen.getByTestId("resume-practice");
    expect(within(indexCard).getByText(t.practiceSetAll)).toBeTruthy();
    fireEvent.click(within(indexCard).getByRole("link", { name: "Resume practice" }));
    await waitFor(() => expect(currentQuestion().id).toBe(second.id));

    clickButton(t.back);
    expect(currentQuestion().id).toBe(first.id);
    expect(localStorage.getItem(PROGRESS_KEY)).toBe(savedProgress);
    clickButton(t.next);
    clickButton(t.next);
    const third = answerCurrent();
    expect(third.id).toBe(before.order[2]);
    expect(progressEntries()[first.id]!.attempts).toBe(1);
    expect(progressEntries()[second.id]!.attempts).toBe(1);
    expect(progressEntries()[third.id]!.attempts).toBe(1);
  });

  it("shows the German resume and end labels", () => {
    seed("Brandenburg", "brandenburg", ["BB1", "BB2"], 1);
    open("/", { land: "Brandenburg", locale: "de" });
    const card = screen.getByTestId("resume-practice");
    expect(within(card).getByRole("link", { name: "Übung fortsetzen" })).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Übung beenden" })).toBeTruthy();
  });

  it("asks before starting another set and keeps the saved session unless replacement is chosen", async () => {
    seed("Brandenburg", "brandenburg", ["BB2", "BB1"], 1, { BB2: BY_ID.get("BB2")!.answerIndex });
    const before = localStorage.getItem(practiceSessionKey("Brandenburg"));
    open("/practice/politik", { land: "Brandenburg", locale: "en" });

    expect(screen.getByRole("heading", { name: t.practiceConflictTitle })).toBeTruthy();
    expect(screen.queryByRole("article")).toBeNull();
    expect(localStorage.getItem(practiceSessionKey("Brandenburg"))).toBe(before);

    clickButton(t.practiceResume);
    await waitFor(() => expect(currentQuestion().id).toBe("BB1"));
    expect(window.location.hash).toBe("#/practice/brandenburg");
    expect(localStorage.getItem(practiceSessionKey("Brandenburg"))).toBe(before);
    cleanup();

    open("/practice/all");
    clickButton(fill(t.practiceReplace, { next: title("all") }));
    expect(screen.getByRole("article")).toBeTruthy();
    const replaced = loadPracticeSession("Brandenburg")!;
    expect(replaced.setKey).toBe("all");
    expect(replaced.position).toBe(0);
    expect(replaced.answers).toEqual({});
  });

  it("removes the saved session when the set is finished", () => {
    seed("Brandenburg", "brandenburg", ["BB1", "BB2"], 1, { BB1: 0 });
    open("/practice/brandenburg", { land: "Brandenburg", locale: "en" });
    answerCurrent();
    clickButton(t.next);
    expect(screen.getByRole("heading", { name: t.setFinished })).toBeTruthy();
    expect(localStorage.getItem(practiceSessionKey("Brandenburg"))).toBeNull();
    cleanup();
    open("/");
    expect(screen.queryByTestId("resume-practice")).toBeNull();
  });

  it("ends a practice session and keeps previously recorded progress", async () => {
    seed("Brandenburg", "brandenburg", ["BB1", "BB2"]);
    open("/practice/brandenburg", { land: "Brandenburg", locale: "en" });
    answerCurrent();
    const savedProgress = localStorage.getItem(PROGRESS_KEY);
    clickButton(t.practiceEnd);
    await waitFor(() => expect(screen.getByRole("heading", { level: 1, name: t.practiceTitle })).toBeTruthy());
    expect(screen.queryByTestId("resume-practice")).toBeNull();
    expect(localStorage.getItem(practiceSessionKey("Brandenburg"))).toBeNull();
    expect(localStorage.getItem(PROGRESS_KEY)).toBe(savedProgress);

    seed("Brandenburg", "brandenburg", ["BB1", "BB2"]);
    cleanup();
    open("/");
    fireEvent.click(within(screen.getByTestId("resume-practice")).getByRole("button", { name: t.practiceEnd }));
    expect(screen.queryByTestId("resume-practice")).toBeNull();
    expect(loadPracticeSession("Brandenburg")).toBeNull();
  });

  it("clears saved sessions only after confirming a progress reset", () => {
    seed("Brandenburg", "brandenburg", ["BB1", "BB2"]);
    seed("Berlin", "berlin", ["BE1", "BE2"]);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open("/progress", { land: "Brandenburg", locale: "en" });

    clickButton(t.resetProgress);
    expect(loadPracticeSession("Brandenburg")).not.toBeNull();
    expect(loadPracticeSession("Berlin")).not.toBeNull();

    confirm.mockReturnValue(true);
    clickButton(t.resetProgress);
    expect(loadPracticeSession("Brandenburg")).toBeNull();
    expect(loadPracticeSession("Berlin")).toBeNull();
  });

  it("clears saved sessions only after a valid, confirmed backup import", async () => {
    seed("Brandenburg", "brandenburg", ["BB1", "BB2"]);
    seed("Berlin", "berlin", ["BE1", "BE2"]);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open("/progress", { land: "Brandenburg", locale: "en" });

    async function upload(content: string) {
      const file = new File([content], "backup.json", { type: "application/json" });
      Object.defineProperty(file, "text", { value: async () => content });
      fireEvent.change(screen.getByLabelText(t.backupImport), { target: { files: [file] } });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    const backup = serializeProgressBackup(recordAnswer(emptyProgress(), QUESTIONS[0]!.id, true, Date.now()));

    await upload("not a backup");
    expect(confirm).not.toHaveBeenCalled();
    expect(loadPracticeSession("Brandenburg")).not.toBeNull();

    await upload(backup);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(loadPracticeSession("Brandenburg")).not.toBeNull();
    expect(loadPracticeSession("Berlin")).not.toBeNull();

    confirm.mockReturnValue(true);
    await upload(backup);
    await waitFor(() => expect(loadPracticeSession("Brandenburg")).toBeNull());
    expect(loadPracticeSession("Berlin")).toBeNull();
    expect(progressEntries()[QUESTIONS[0]!.id]!.attempts).toBe(1);
  });

  it("skips unknown question ids from older saved sessions", () => {
    localStorage.setItem(
      practiceSessionKey("Brandenburg"),
      JSON.stringify({
        setKey: "brandenburg",
        order: ["BB1", "OLD1", "BB2", "OLD2", "BB3"],
        position: 2,
        answers: { BB1: 1, OLD1: 0 },
      }),
    );
    expect(loadPracticeSession("Brandenburg")).toEqual({
      version: 1,
      setKey: "brandenburg",
      order: ["BB1", "BB2", "BB3"],
      position: 1,
      answers: { BB1: 1 },
    });
    open("/practice/brandenburg", { land: "Brandenburg", locale: "en" });
    expect(currentQuestion().id).toBe("BB2");
    cleanup();

    seed("Brandenburg", "brandenburg", ["BB1", "OLD1", "BB2"], 1);
    open("/practice/brandenburg");
    expect(currentQuestion().id).toBe("BB2");
    cleanup();

    seed("Brandenburg", "brandenburg", ["OLD1", "OLD2"]);
    open("/");
    expect(screen.queryByTestId("resume-practice")).toBeNull();
  });

  it("keeps separate Brandenburg and Berlin sessions", () => {
    open("/practice/brandenburg", { land: "Brandenburg", locale: "en" });
    const bb = answerCurrent();
    clickButton(t.next);
    const bbCurrent = currentQuestion();

    chooseLand("Berlin");
    expect(screen.queryByRole("heading", { name: t.practiceConflictTitle })).toBeNull();
    const be = answerCurrent();
    expect(questionsForLand("Berlin").some((q) => q.id === be.id && q.state === "Berlin")).toBe(true);
    const beBefore = loadPracticeSession("Berlin")!;

    chooseLand("Brandenburg");
    expect(currentQuestion().id).toBe(bbCurrent.id);
    expect(loadPracticeSession("Brandenburg")!.answers).toEqual({ [bb.id]: bb.answerIndex });
    expect(loadPracticeSession("Berlin")).toEqual(beBefore);
    clickButton(t.practiceEnd);
    expect(loadPracticeSession("Brandenburg")).toBeNull();
    expect(loadPracticeSession("Berlin")).toEqual(beBefore);
    cleanup();

    open("/", { land: "Brandenburg" });
    expect(screen.queryByTestId("resume-practice")).toBeNull();
    chooseLand("Berlin");
    expect(within(screen.getByTestId("resume-practice")).getByText(/Berlin \(10 state questions\)/)).toBeTruthy();
  });

  it("continues practising and shows a notice when saving fails", () => {
    const originalSet = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.includes("einb-trainer.practice-session.")) throw new DOMException("Quota exceeded", "QuotaExceededError");
      return originalSet.call(this, key, value);
    });
    open("/practice/brandenburg", { land: "Brandenburg", locale: "en" });
    expect(screen.getByText(t.practiceSaveFailed)).toBeTruthy();
    const first = answerCurrent();
    clickButton(t.next);
    expect(currentQuestion().id).not.toBe(first.id);
    expect(screen.getByText(t.practiceSaveFailed)).toBeTruthy();
    expect(progressEntries()[first.id]!.attempts).toBe(1);
    expect(loadPracticeSession("Brandenburg")).toBeNull();
  });
});
