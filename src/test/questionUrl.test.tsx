// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { QUESTIONS } from "@/lib/questions";
import { buildQuestionSearch, parseQuestionParam } from "@/lib/questionUrl";
import { PracticeIndex, PracticeSession } from "@/pages/Practice";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";

const target = QUESTIONS[5]!;
const validIds = new Set(QUESTIONS.map((q) => q.id));

describe("questionUrl deep link (EINB-15)", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
    localStorage.clear();
  });

  it("parses valid ?q=<id> and rejects unknown or empty values", () => {
    expect(parseQuestionParam(`?q=${target.id}`, validIds)).toBe(target.id);
    expect(parseQuestionParam("?q=does-not-exist", validIds)).toBeNull();
    expect(parseQuestionParam("", validIds)).toBeNull();
    expect(buildQuestionSearch(target.id)).toBe(`?q=${encodeURIComponent(target.id)}`);
    expect(buildQuestionSearch(null)).toBe("");
  });

  it("opens the deep-linked question directly in PracticeSession", () => {
    window.history.replaceState(null, "", `/?q=${encodeURIComponent(target.id)}`);
    render(
      <LocaleProvider>
        <ProgressProvider>
          <PracticeSession setKey="all" />
        </ProgressProvider>
      </LocaleProvider>,
    );
    expect(screen.getByText(target.question)).toBeTruthy();
  });

  it("falls back cleanly in PracticeSession when ?q= is unknown", () => {
    window.history.replaceState(null, "", "/?q=unknown-question-id");
    render(
      <LocaleProvider>
        <ProgressProvider>
          <PracticeSession setKey="all" />
        </ProgressProvider>
      </LocaleProvider>,
    );
    expect(screen.getByRole("article")).toBeTruthy();
  });

  it("opens a valid ?q=<id> directly from PracticeIndex and falls back on unknown IDs", () => {
    window.history.replaceState(null, "", `/?q=${encodeURIComponent(target.id)}`);
    const { unmount } = render(
      <LocaleProvider>
        <ProgressProvider>
          <PracticeIndex />
        </ProgressProvider>
      </LocaleProvider>,
    );
    expect(screen.getByText(target.question)).toBeTruthy();
    unmount();

    window.history.replaceState(null, "", "/?q=unknown-id");
    render(
      <LocaleProvider>
        <ProgressProvider>
          <PracticeIndex />
        </ProgressProvider>
      </LocaleProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  });
});
