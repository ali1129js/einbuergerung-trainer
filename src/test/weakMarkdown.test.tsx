// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyProgress, recordAnswer } from "@/lib/progress";
import { browserKV, saveProgress } from "@/lib/storage";
import { BY_ID, QUESTIONS } from "@/lib/questions";
import { escapeMarkdownCell, formatWeakMarkdown } from "@/lib/weakMarkdown";
import { WeakList } from "@/pages/Weak";
import type { Question } from "@/schema";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";
import { Router } from "wouter";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("weakMarkdown (EINB-19)", () => {
  it("escapes pipes and collapses newlines for Markdown table cells", () => {
    expect(escapeMarkdownCell("A | B\nLine 2\r\nLine 3")).toBe("A \\| B Line 2 Line 3");
  });

  it("formats DE and EN Markdown tables with wrong counts and ?q= links using real questions", () => {
    const q0 = QUESTIONS[0]!;
    const q1 = QUESTIONS[1]!;
    let p = emptyProgress();
    p = recordAnswer(p, q0.id, false, 1000);
    p = recordAnswer(p, q0.id, false, 2000);
    p = recordAnswer(p, q1.id, false, 3000);

    const en = formatWeakMarkdown([q0.id, q1.id], BY_ID, p, "en", { baseUrl: "https://example.test/#/practice" });
    expect(en).toContain("# Einbürgerungstrainer — Weak Questions");
    expect(en).toContain("**Weak questions:** 2");
    expect(en).toContain("| # | Question | Wrong | Link |");
    expect(en).toContain(`| ${q0.id} | ${escapeMarkdownCell(q0.question)} | 2× | [${q0.id}](https://example.test/#/practice?q=${q0.id}) |`);

    const de = formatWeakMarkdown([q0.id], BY_ID, p, "de", { baseUrl: "" });
    expect(de).toContain("# Einbürgerungstrainer — Schwachstellen");
    expect(de).toContain("| Nr. | Frage | Falsch | Link |");
    expect(de).toContain(`[${q0.id}](?q=${q0.id})`);
  });

  it("escapes pipes and newlines inside a question's text", () => {
    const base = QUESTIONS[0]!;
    const tricky: Question = { ...base, question: "Option A | Option B\nSecond line" };
    const map = new Map<string, Question>([[tricky.id, tricky]]);
    const p = recordAnswer(emptyProgress(), tricky.id, false, 1000);
    const md = formatWeakMarkdown([tricky.id], map, p, "en");
    expect(md).toContain("Option A \\| Option B Second line");
  });

  it("renders Download .md button on WeakList when weak questions exist and triggers download", () => {
    const q0 = QUESTIONS[0]!;
    let p = emptyProgress();
    p = recordAnswer(p, q0.id, false, 1000);
    saveProgress(browserKV(), p);

    const createObjectURL = vi.fn().mockReturnValue("blob:mock-weak-md");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, configurable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(
      <Router>
        <LocaleProvider>
          <ProgressProvider>
            <WeakList />
          </ProgressProvider>
        </LocaleProvider>
      </Router>,
    );

    const btn = screen.getByRole("button", { name: "Download .md" });
    fireEvent.click(btn);

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toContain("Weak questions downloaded as Markdown.");
  });

  it("omits Download .md button when there are no weak questions", () => {
    render(
      <Router>
        <LocaleProvider>
          <ProgressProvider>
            <WeakList />
          </ProgressProvider>
        </LocaleProvider>
      </Router>,
    );

    expect(screen.queryByRole("button", { name: "Download .md" })).toBeNull();
  });
});
