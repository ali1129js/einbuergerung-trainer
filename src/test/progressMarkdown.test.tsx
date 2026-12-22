// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyProgress, recordAnswer } from "@/lib/progress";
import { formatProgressMarkdown } from "@/lib/progressMarkdown";
import { QUESTIONS } from "@/lib/questions";
import { ProgressPage } from "@/pages/ProgressPage";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";
import { ThemeProvider } from "@/state/ThemeContext";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("progressMarkdown (EINB-16)", () => {
  it("formats overall readiness and per-topic table in EN and DE", () => {
    const q0 = QUESTIONS[0]!;
    let p = emptyProgress();
    p = recordAnswer(p, q0.id, true, 1000);
    p = recordAnswer(p, q0.id, true, 2000);

    const en = formatProgressMarkdown(QUESTIONS, p, "en");
    expect(en).toContain("# Einbürgerungstrainer — Progress Summary");
    expect(en).toContain("**Readiness:**");
    expect(en).toContain("| Topic | Learned | Seen | Weak | Accuracy |");
    expect(en).toContain(q0.topic);

    const de = formatProgressMarkdown(QUESTIONS, p, "de");
    expect(de).toContain("# Einbürgerungstrainer — Fortschritt");
    expect(de).toContain("**Bereitschaft:**");
    expect(de).toContain("| Thema | Gelernt | Gesehen | Schwach | Genauigkeit |");
  });

  it("copies Markdown from ProgressPage and announces polite status", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(
      <LocaleProvider>
        <ThemeProvider>
          <ProgressProvider>
            <ProgressPage />
          </ProgressProvider>
        </ThemeProvider>
      </LocaleProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy as Markdown" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    expect(writeText.mock.calls[0]?.[0]).toContain("# Einbürgerungstrainer — Progress Summary");
    expect(screen.getByRole("status").textContent).toContain("Progress copied as Markdown.");
  });
});
