// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";

import { composeMockTest } from "@/lib/mockTest";
import { loadMock, MOCK_KEY } from "@/lib/mockStore";
import { browserKV } from "@/lib/storage";
import { BY_ID, QUESTIONS } from "@/lib/questions";
import { MockTest } from "@/pages/MockTest";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

const ids = composeMockTest(QUESTIONS, () => 0.42);
const correct = (i: number) => BY_ID.get(ids[i]!)!.answerIndex;
const wrong = (i: number) => (correct(i) + 1) % BY_ID.get(ids[i]!)!.options.length;

window.scrollTo = () => {};

function seed(extra: Record<string, unknown> = {}) {
  const startedAt = Date.now() - 60_000;
  localStorage.setItem(
    MOCK_KEY,
    JSON.stringify({
      ids,
      answers: { [ids[1]!]: correct(1), [ids[3]!]: wrong(3), [ids[4]!]: correct(4) },
      startedAt,
      finishedAt: startedAt + 30_000,
      current: 0,
      ...extra,
    }),
  );
}

function renderMock(locale: "en" | "de" = "en") {
  localStorage.setItem("einb-trainer.locale.v1", JSON.stringify(locale));
  return render(
    <LocaleProvider>
      <ProgressProvider>
        <Router>
          <MockTest />
        </Router>
      </ProgressProvider>
    </LocaleProvider>,
  );
}

const section = () => document.querySelector<HTMLDetailsElement>("details.marked-review");
const items = () => Array.from(document.querySelectorAll<HTMLElement>(".marked-review-item"));
const storage = () =>
  Object.fromEntries(
    Array.from({ length: localStorage.length }, (_, i) => {
      const key = localStorage.key(i)!;
      return [key, localStorage.getItem(key)];
    }),
  );

describe("Marked questions on the mock test result (EINB-30)", () => {
  it.each([{}, { flagged: [] }])("hides the section without marked questions: %j", (extra) => {
    seed(extra);
    renderMock();
    expect(screen.getByText("2/33")).toBeTruthy();
    expect(section()).toBeNull();
    expect(screen.queryByText(/Marked questions/)).toBeNull();
    expect(loadMock(browserKV())?.flagged).toEqual(
      "flagged" in extra ? extra.flagged : undefined,
    );
  });

  it("lists correct, wrong and unanswered marked questions in test order", () => {
    seed({ flagged: [ids[5]!, ids[1]!, ids[3]!] });
    renderMock();
    const el = section()!;
    expect(el.open).toBe(false);
    expect(el.querySelector("summary")?.textContent).toBe("Marked questions (3)");
    const mistakes = screen.getByRole("heading", { name: /Review of mistakes/ });
    expect(el.compareDocumentPosition(mistakes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const before = storage();
    fireEvent.click(el.querySelector("summary")!);
    expect(el.open).toBe(true);
    expect(items().map((item) => item.querySelector(".eyebrow")?.textContent)).toEqual([
      "Question 2",
      "Question 4",
      "Question 6",
    ]);
    expect(items().map((item) => item.querySelector(":scope > p .badge")?.textContent)).toEqual([
      "Correct",
      "Wrong",
      "Not answered",
    ]);
    for (const item of items()) {
      const options = Array.from(item.querySelectorAll<HTMLButtonElement>(".option"));
      expect(options.length).toBeGreaterThan(0);
      expect(options.every((o) => o.disabled)).toBe(true);
      expect(item.querySelectorAll(".option--correct")).toHaveLength(1);
    }
    expect(storage()).toEqual(before);
    expect(screen.getByText("2/33")).toBeTruthy();

    const outside = Array.from(document.querySelectorAll("article")).filter(
      (a) => !el.contains(a),
    );
    expect(outside).toHaveLength(31);
    expect(outside.map((a) => a.querySelector(".eyebrow")?.textContent)).toContain("Question 4");
    expect(outside.map((a) => a.querySelector(".eyebrow")?.textContent)).toContain("Question 6");
  });

  it("restores the marked questions after a reload, collapsed again, in German", () => {
    seed({ flagged: [ids[1]!, ids[3]!, ids[5]!] });
    const view = renderMock("de");
    fireEvent.click(section()!.querySelector("summary")!);
    expect(section()!.open).toBe(true);
    view.unmount();

    renderMock("de");
    expect(section()!.open).toBe(false);
    expect(section()!.querySelector("summary")?.textContent).toBe("Markierte Fragen (3)");
    expect(items().map((item) => item.querySelector(":scope > p .badge")?.textContent)).toEqual([
      "Richtig",
      "Falsch",
      "Nicht beantwortet",
    ]);
  });

  it("keeps scoring and progress unchanged when a marked test is finished", async () => {
    seed({ finishedAt: undefined, flagged: [ids[1]!, ids[3]!, ids[5]!] });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    renderMock();
    fireEvent.click(screen.getByRole("button", { name: "Finish test now", hidden: true }));
    expect(screen.getByText("2/33")).toBeTruthy();
    const before = storage();
    const copy = screen.getByRole("button", { name: /Copy result/i });
    fireEvent.click(copy);
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    fireEvent.click(section()!.querySelector("summary")!);
    fireEvent.click(copy);
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(writeText.mock.calls[1]).toEqual(writeText.mock.calls[0]);
    expect(storage()).toEqual(before);
    expect(screen.getByText("2/33")).toBeTruthy();
  });
});
