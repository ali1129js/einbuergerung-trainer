// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QUESTIONS } from "@/lib/questions";
import { formatQuestionText } from "@/lib/questionText";
import { QuestionView } from "@/components/QuestionView";
import { LocaleProvider } from "@/state/LocaleContext";

const q = QUESTIONS[3]!;

describe("questionText (EINB-18)", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("formats question and options in EN without revealing the answer", () => {
    const text = formatQuestionText(q, "en");
    expect(text).toContain(`Question ${q.id}`);
    expect(text).toContain(q.question.trim());
    expect(text).toContain(`A) ${q.options[0]!.trim()}`);
    expect(text).not.toContain("Correct answer");
    expect(text).not.toContain("Link");
  });

  it("adds DE revealed answer and ?q= link", () => {
    const text = formatQuestionText(q, "de", { reveal: true, baseUrl: "https://x.test/app/" });
    expect(text).toContain(`Frage ${q.id}`);
    expect(text).toContain("Richtige Antwort: ");
    expect(text).toContain(q.options[q.answerIndex]!.trim());
    expect(text).toContain(`https://x.test/app/?q=${encodeURIComponent(q.id)}`);
  });

  it("copies via the Copy button and announces politely", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(
      <LocaleProvider>
        <QuestionView q={q} selected={undefined} reveal={false} />
      </LocaleProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(screen.getByText("Question copied.")).toBeTruthy());
    expect(writeText.mock.calls[0]![0]).toContain(q.question.trim());
  });

  it("shows a failure message when clipboard is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    render(
      <LocaleProvider>
        <QuestionView q={q} selected={undefined} reveal={false} />
      </LocaleProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(screen.getByText("Could not copy the question.")).toBeTruthy());
  });
});
