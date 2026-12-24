// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { formatMockResultText } from "@/lib/mockResultText";
import { composeMockTest, scoreMockTest, type Answers } from "@/lib/mockTest";
import { MOCK_KEY } from "@/lib/mockStore";
import { BY_ID, QUESTIONS } from "@/lib/questions";
import { MockTest } from "@/pages/MockTest";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const ids = composeMockTest(QUESTIONS, () => 0.42);

/** Answer the first correctCount questions correctly, wrong the next wrongCount, leave the rest blank. */
function answers(correctCount: number, wrongCount: number): Answers {
  const a: Answers = {};
  ids.forEach((id, i) => {
    const q = BY_ID.get(id)!;
    if (i < correctCount) a[id] = q.answerIndex;
    else if (i < correctCount + wrongCount) a[id] = (q.answerIndex + 1) % q.options.length;
  });
  return a;
}

function seedFinished(a: Answers) {
  localStorage.setItem(
    MOCK_KEY,
    JSON.stringify({ ids, answers: a, startedAt: 1_000_000, finishedAt: 1_000_000 + 12 * 60_000 + 5_000, current: 0 }),
  );
}

function renderMock(locale: "en" | "de") {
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

describe("formatMockResultText (EINB-25)", () => {
  it("formats a passed result in English", () => {
    const a = answers(20, 10);
    const result = scoreMockTest(ids, a, BY_ID);
    expect(result.passed).toBe(true);
    const text = formatMockResultText({ result, ids, tookMs: 725_000 }, "en");
    expect(text).toBe(
      [
        "Einbürgerungstrainer – Mock test result",
        "Score: 20 out of 33",
        "Result: Passed",
        "Pass mark: 17",
        "Time taken: 12:05",
        "Answered: 30 of 33",
        "Missed questions (no.): " + Array.from({ length: 13 }, (_, i) => i + 21).join(", "),
      ].join("\n"),
    );
  });

  it("formats a failed result in German", () => {
    const a = answers(10, 5);
    const result = scoreMockTest(ids, a, BY_ID);
    expect(result.passed).toBe(false);
    const text = formatMockResultText({ result, ids, tookMs: 60_000 }, "de");
    expect(text).toBe(
      [
        "Einbürgerungstrainer – Ergebnis Probetest",
        "Punktzahl: 10 von 33",
        "Ergebnis: Nicht bestanden",
        "Bestehensgrenze: 17",
        "Benötigte Zeit: 01:00",
        "Beantwortet: 15 von 33",
        "Falsch beantwortete Fragen (Nr.): " + Array.from({ length: 23 }, (_, i) => i + 11).join(", "),
      ].join("\n"),
    );
  });

  it("says none / keine when nothing was missed", () => {
    const result = scoreMockTest(ids, answers(33, 0), BY_ID);
    expect(formatMockResultText({ result, ids, tookMs: 0 }, "en")).toContain("Missed questions (no.): none");
    expect(formatMockResultText({ result, ids, tookMs: 0 }, "de")).toContain("Falsch beantwortete Fragen (Nr.): keine");
  });
});

describe("Mock result copy button (EINB-25)", () => {
  it("copies the English plain-text result and announces Copied politely", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    seedFinished(answers(20, 10));
    renderMock("en");
    const status = screen.getByTestId("mock-copy-status");
    expect(status.getAttribute("role")).toBe("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toBe("");

    fireEvent.click(screen.getByRole("button", { name: "Copy result" }));
    await waitFor(() => expect(status.textContent).toBe("Copied"));
    const result = scoreMockTest(ids, answers(20, 10), BY_ID);
    expect(writeText).toHaveBeenCalledWith(
      formatMockResultText({ result, ids, tookMs: 725_000 }, "en"),
    );
    expect(writeText.mock.calls[0]![0]).toContain("Score: 20 out of 33");
  });

  it("copies the German plain-text result and shows Kopiert", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    seedFinished(answers(10, 5));
    renderMock("de");
    fireEvent.click(screen.getByRole("button", { name: "Ergebnis kopieren" }));
    await waitFor(() => expect(screen.getByTestId("mock-copy-status").textContent).toBe("Kopiert"));
    expect(writeText.mock.calls[0]![0]).toContain("Punktzahl: 10 von 33");
    expect(writeText.mock.calls[0]![0]).toContain("Ergebnis: Nicht bestanden");
  });

  it("reports politely when the clipboard is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    seedFinished(answers(20, 10));
    renderMock("en");
    fireEvent.click(screen.getByRole("button", { name: "Copy result" }));
    await waitFor(() =>
      expect(screen.getByTestId("mock-copy-status").textContent).toBe("Could not copy the result."),
    );
  });
});
