// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCALE_KEY } from "@/lib/i18n";
import { emptyProgress, recordAnswer } from "@/lib/progress";
import { formatProgressMarkdown, progressMarkdownFilename } from "@/lib/progressMarkdown";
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

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

describe("progressMarkdown download (EINB-22)", () => {
  function mockDownload() {
    const createObjectURL = vi.fn().mockReturnValue("blob:mock-progress-md");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, configurable: true });
    const downloads: string[] = [];
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloads.push(this.download);
      });
    return { createObjectURL, clickSpy, downloads };
  }

  function renderPage() {
    render(
      <LocaleProvider>
        <ThemeProvider>
          <ProgressProvider>
            <ProgressPage />
          </ProgressProvider>
        </ThemeProvider>
      </LocaleProvider>,
    );
  }

  it("builds a dated .md file name per language", () => {
    const now = new Date("2026-12-24T10:00:00Z");
    expect(progressMarkdownFilename("en", now)).toBe("einbuergerung-progress-2026-12-24.md");
    expect(progressMarkdownFilename("de", now)).toBe("einbuergerung-fortschritt-2026-12-24.md");
  });

  it("downloads the same Markdown the Copy button copies (EN)", async () => {
    const { createObjectURL, clickSpy, downloads } = mockDownload();
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Download .md" }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(downloads[0]).toMatch(/^einbuergerung-progress-\d{4}-\d{2}-\d{2}\.md$/);
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("text/markdown;charset=utf-8");
    expect(await readBlob(blob)).toBe(formatProgressMarkdown(QUESTIONS, emptyProgress(), "en"));
    expect(screen.getByRole("status").textContent).toContain(
      "Progress summary downloaded as Markdown.",
    );
  });

  it("shows the German label and file name in German", () => {
    localStorage.setItem(LOCALE_KEY, JSON.stringify("de"));
    const { downloads } = mockDownload();
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Als .md herunterladen" }));
    expect(downloads[0]).toMatch(/^einbuergerung-fortschritt-\d{4}-\d{2}-\d{2}\.md$/);
    expect(screen.getByRole("status").textContent).toContain(
      "Fortschritt als Markdown heruntergeladen.",
    );
  });
});
