// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";

import { composeMockTest } from "@/lib/mockTest";
import { loadMock, MOCK_KEY } from "@/lib/mockStore";
import { browserKV, PROGRESS_KEY } from "@/lib/storage";
import { BY_ID, QUESTIONS } from "@/lib/questions";
import { MockTest } from "@/pages/MockTest";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const ids = composeMockTest(QUESTIONS, () => 0.42);


function seed(extra: Record<string, unknown> = {}) {
  const startedAt = Date.now();
  localStorage.setItem(
    MOCK_KEY,
    JSON.stringify({
      ids,
      answers: { [ids[0]!]: BY_ID.get(ids[0]!)!.answerIndex },
      startedAt,
      current: 0,
      ...extra,
    }),
  );
  return startedAt;
}

window.scrollTo = () => {};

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

const grid = (n: number) =>
  document.querySelectorAll<HTMLButtonElement>(".qgrid button")[n - 1]!;
const toggle = () => fireEvent.click(screen.getByRole("button", { name: "Mark for review" }));
const saved = () => loadMock(browserKV())!;

describe("Mark mock test questions for review (EINB-29)", () => {
  it("loads an older saved test with no marks and keeps its data", () => {
    const startedAt = seed({ current: 2 });
    renderMock();
    expect(screen.getByText("Marked: 0")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mark for review" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByRole("button", { name: "Next marked question" })).toBeNull();
    expect(saved()).toMatchObject({ startedAt, current: 2, answers: { [ids[0]!]: BY_ID.get(ids[0]!)!.answerIndex } });
  });

  it("marks and unmarks answered and unanswered questions and keeps marks after reload", () => {
    seed();
    const view = renderMock();
    toggle();
    expect(screen.getByRole("button", { name: "Mark for review" }).getAttribute("aria-pressed")).toBe("true");
    expect(grid(1).getAttribute("aria-label")).toBe("Question 1, answered, marked");
    expect(grid(1).querySelector("[aria-hidden='true']")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Next marked question" })).toBeNull();

    fireEvent.click(grid(3));
    toggle();
    expect(grid(3).getAttribute("aria-label")).toBe("Question 3, marked");
    expect(screen.getByText("Marked: 2")).toBeTruthy();
    expect(saved().answers).toEqual({ [ids[0]!]: BY_ID.get(ids[0]!)!.answerIndex });
    expect(localStorage.getItem(PROGRESS_KEY) ?? "").not.toContain(ids[2]!);

    view.unmount();
    renderMock();
    expect(screen.getByText("Marked: 2")).toBeTruthy();
    toggle();
    expect(grid(3).getAttribute("aria-label")).toBe("Question 3");
    expect(saved().flagged).toEqual([ids[0]]);
  });

  it("moves to the next marked question and wraps around", () => {
    seed({ flagged: [ids[1]!, ids[4]!] });
    renderMock();
    const next = () => fireEvent.click(screen.getByRole("button", { name: "Next marked question" }));
    next();
    expect(saved().current).toBe(1);
    next();
    expect(saved().current).toBe(4);
    next();
    expect(saved().current).toBe(1);
  });

  it("does not change scoring and starts a new test without marks", () => {
    seed({ flagged: [ids[0]!, ids[1]!] });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    renderMock();
    fireEvent.click(screen.getByRole("button", { name: "Finish test now", hidden: true }));
    expect(confirm).toHaveBeenCalled();
    expect(screen.getByText("1/33")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "New mock test" }));
    fireEvent.click(screen.getByRole("button", { name: "Start mock test" }));
    expect(screen.getByText("Marked: 0")).toBeTruthy();
    expect(saved().flagged ?? []).toEqual([]);
    confirm.mockRestore();
  });

  it("uses German labels", () => {
    seed({ flagged: [ids[0]!, ids[1]!] });
    renderMock("de");
    expect(screen.getByRole("button", { name: "Zur Überprüfung markieren" })).toBeTruthy();
    expect(screen.getByText("Markiert: 2")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Nächste markierte Frage" })).toBeTruthy();
    expect(grid(2).getAttribute("aria-label")).toBe("Frage 2, markiert");
  });
});
