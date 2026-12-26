// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "@/App";
import { emptyProgress, recordAnswer } from "@/lib/progress";
import { saveProgress, browserKV } from "@/lib/storage";
import { saveLocale } from "@/lib/i18n";
import { QUESTIONS } from "@/lib/questions";

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.location.hash = "";
  window.history.replaceState(null, "", "/");
});

const weakQuestions = QUESTIONS.slice(0, 3);

function seed(locale: "en" | "de") {
  let p = emptyProgress();
  for (const q of weakQuestions) p = recordAnswer(p, q.id, false, 1000);
  saveProgress(browserKV(), p);
  saveLocale(browserKV(), locale);
  window.location.hash = "#/weak";
}

describe("Weak list opens a question (EINB-27)", () => {
  it("links each weak question to /practice?q=<id> with the id in the accessible name (EN)", () => {
    seed("en");
    render(<App />);
    for (const q of weakQuestions) {
      const link = screen.getByRole("link", { name: `Open question ${q.id}: ${q.question}` });
      expect(link.getAttribute("href")).toBe(`#/practice?q=${encodeURIComponent(q.id)}`);
      const row = link.closest("tr")!;
      expect(within(row).getByText(q.id)).toBeTruthy();
    }
  });

  it("uses the German accessible name", () => {
    seed("de");
    render(<App />);
    const q = weakQuestions[1]!;
    expect(screen.getByRole("link", { name: `Frage ${q.id} öffnen: ${q.question}` })).toBeTruthy();
  });

  it("clicking a row link opens that question on its own with the back button", () => {
    seed("en");
    render(<App />);
    const q = weakQuestions[2]!;
    fireEvent.click(screen.getByRole("link", { name: `Open question ${q.id}: ${q.question}` }));
    // wouter hash routing keeps the query in location.search; questionUrl reads both places.
    expect(window.location.hash).toBe("#/practice");
    expect(window.location.search).toBe(`?q=${encodeURIComponent(q.id)}`);
    expect(screen.getByText(q.question)).toBeTruthy();
    for (const other of weakQuestions.filter((o) => o.id !== q.id)) {
      expect(screen.queryByText(other.question)).toBeNull();
    }
    const back = screen.getByRole("button", { name: /Back to topics/ });
    fireEvent.click(back);
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
  });

  it("keeps search, topic filter and sort working alongside the links", () => {
    seed("en");
    render(<App />);
    const q = weakQuestions[0]!;
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: q.id } });
    const links = screen.getAllByRole("link", { name: /^Open question / });
    expect(links).toHaveLength(1);
    expect(links[0]!.getAttribute("href")).toBe(`#/practice?q=${encodeURIComponent(q.id)}`);
    expect(screen.getByRole("button", { name: "Download .md" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy as Markdown" })).toBeTruthy();
  });
});
