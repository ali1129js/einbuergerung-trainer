// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Router } from "wouter";
import { emptyProgress, recordAnswer, weakIds } from "@/lib/progress";
import { saveProgress, browserKV } from "@/lib/storage";
import { BY_ID, QUESTIONS } from "@/lib/questions";
import { formatWeakMarkdown } from "@/lib/weakMarkdown";
import { WeakList } from "@/pages/Weak";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

let seeded = emptyProgress();

function seed() {
  let p = emptyProgress();
  for (const q of QUESTIONS.slice(0, 4)) {
    p = recordAnswer(p, q.id, false, 1000);
  }
  seeded = p;
  saveProgress(browserKV(), p);
}

function renderWeak(locale: "en" | "de") {
  localStorage.setItem("einb-trainer.locale.v1", JSON.stringify(locale));
  return render(
    <LocaleProvider>
      <ProgressProvider>
        <Router>
          <WeakList />
        </Router>
      </ProgressProvider>
    </LocaleProvider>,
  );
}

function expectedMarkdown(locale: "en" | "de"): string {
  const baseUrl = `${window.location.origin}${window.location.pathname}#/practice`;
  return formatWeakMarkdown(weakIds(seeded), BY_ID, seeded, locale, { baseUrl });
}

describe("Weak list copy as Markdown (EINB-26)", () => {
  it("copies the same Markdown as the download in English, shows Copied for 2 seconds and announces politely", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    seed();
    renderWeak("en");
    const btn = screen.getByRole("button", { name: "Copy as Markdown" });
    const download = screen.getByRole("button", { name: "Download .md" });
    expect(download.nextElementSibling).toBe(btn);

    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(btn);
    await waitFor(() => expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy());
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(expectedMarkdown("en"));
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toBe("Weak questions copied as Markdown.");
    expect(screen.getAllByRole("status")).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByRole("button", { name: "Copy as Markdown" })).toBeTruthy();
  });

  it("copies the full weak list, not only the filtered rows", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    seed();
    renderWeak("en");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzzz-no-such-question" } });
    fireEvent.click(screen.getByRole("button", { name: "Copy as Markdown" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText).toHaveBeenCalledWith(expectedMarkdown("en"));
    expect(writeText.mock.calls[0]![0]).toContain("**Weak questions:** 4");
  });

  it("copies the German Markdown and shows Kopiert", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    seed();
    renderWeak("de");
    fireEvent.click(screen.getByRole("button", { name: "Als Markdown kopieren" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Kopiert" })).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith(expectedMarkdown("de"));
    expect(screen.getByRole("status").textContent).toBe("Schwachstellen als Markdown kopiert.");
  });

  it("announces a short failure note when the clipboard is unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    seed();
    renderWeak("en");
    fireEvent.click(screen.getByRole("button", { name: "Copy as Markdown" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Could not copy the weak questions."));
    expect(screen.getByRole("button", { name: "Copy as Markdown" })).toBeTruthy();
  });

  it("announces the German failure note when writing is rejected", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    seed();
    renderWeak("de");
    fireEvent.click(screen.getByRole("button", { name: "Als Markdown kopieren" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe("Schwachstellen konnten nicht kopiert werden."),
    );
  });

  it("has no copy button when there are no weak questions", () => {
    renderWeak("en");
    expect(screen.queryByRole("button", { name: "Copy as Markdown" })).toBeNull();
  });
});
