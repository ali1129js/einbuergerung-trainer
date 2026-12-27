// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LOCALE_KEY, STRINGS, type Locale } from "@/lib/i18n";
import { QUESTIONS } from "@/lib/questions";
import { memoryKV } from "@/lib/storage";
import { PracticeSession } from "@/pages/Practice";
import type { Question } from "@/schema";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

type Action = "correct" | "wrong" | "skip";

function finish(locale: Locale, action: (index: number) => Action) {
  const kv = memoryKV();
  kv.setItem(LOCALE_KEY, JSON.stringify(locale));
  render(
    <LocaleProvider kv={kv}>
      <ProgressProvider>
        <PracticeSession setKey="brandenburg" />
      </ProgressProvider>
    </LocaleProvider>,
  );
  const t = STRINGS[locale];
  const seen: { q: Question; action: Action; chosen: number }[] = [];
  while (!screen.queryByRole("heading", { name: t.setFinished })) {
    const article = screen.getByRole("article");
    const text = article.querySelector(".q-text")?.textContent;
    const q = QUESTIONS.find((item) => item.section === "state" && item.question === text)!;
    const act = action(seen.length);
    const chosen = act === "wrong" ? (q.answerIndex + 1) % q.options.length : q.answerIndex;
    if (act !== "skip") {
      const option = article.querySelectorAll<HTMLButtonElement>(".option")[chosen]!;
      fireEvent.click(option);
    }
    seen.push({ q, action: act, chosen });
    fireEvent.click(screen.getByRole("button", { name: act === "skip" ? t.skip : t.next }));
    if (seen.length > 20) throw new Error("Practice set did not finish");
  }
  return seen;
}

describe("practice set mistake review (EINB-28)", () => {
  it.each(["en", "de"] as const)("lists only this session's wrong answers in %s", (locale) => {
    const t = STRINGS[locale];
    const seen = finish(locale, (i) => (i === 1 || i === 4 ? "wrong" : i === 2 ? "skip" : "correct"));
    const heading = screen.getByRole("heading", { name: new RegExp(t.practiceReviewMistakes) });
    expect(heading.textContent).toBe(locale === "de" ? "Fehler ansehen 2" : "Review mistakes 2");
    expect(within(heading).getByText("2").className).toContain("badge");
    const review = screen.getByRole("region", { name: new RegExp(t.practiceReviewMistakes) });
    const articles = within(review).getAllByRole("article");
    const wrong = seen.filter((s) => s.action === "wrong");
    expect(articles).toHaveLength(2);
    wrong.forEach(({ q, chosen }, i) => {
      const article = articles[i]!;
      expect(article.querySelector(".q-text")?.textContent).toBe(q.question);
      const options = article.querySelectorAll<HTMLButtonElement>(".option");
      expect(options[chosen]!.className).toContain("option--wrong");
      expect(options[chosen]!.textContent).toContain(t.yourAnswer);
      expect(options[q.answerIndex]!.className).toContain("option--correct");
      expect(options[q.answerIndex]!.textContent).toContain(t.correctFlag);
      for (const option of options) expect(option.disabled).toBe(true);
    });
    expect(screen.queryByText(t.noMistakes)).toBeNull();
    expect(screen.getByRole("link", { name: t.backToTopics }).getAttribute("href")).toContain("/practice");
  });

  it.each(["en", "de"] as const)("says there are no mistakes after a perfect set in %s", (locale) => {
    const t = STRINGS[locale];
    const seen = finish(locale, () => "correct");
    expect(seen).toHaveLength(10);
    const heading = screen.getByRole("heading", { name: new RegExp(t.practiceReviewMistakes) });
    expect(within(heading).getByText("0")).toBeTruthy();
    expect(screen.getByText(t.noMistakes)).toBeTruthy();
    expect(screen.queryByRole("article")).toBeNull();
  });
});
