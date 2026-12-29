// @vitest-environment jsdom
import { cleanup, render, screen, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { LOCALE_KEY } from "@/lib/i18n";
import { composeMockTest, MOCK_DURATION_MS } from "@/lib/mockTest";
import { BERLIN_MOCK_KEY, MOCK_KEY } from "@/lib/mockStore";
import { BY_ID, QUESTIONS } from "@/lib/questions";

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.location.hash = "";
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const ids = composeMockTest(QUESTIONS, () => 0.42);

function seed(extra: Record<string, unknown> = {}, key = MOCK_KEY) {
  const startedAt = typeof extra.startedAt === "number" ? extra.startedAt : Date.now();
  const state = {
    ids,
    answers: { [ids[0]!]: BY_ID.get(ids[0]!)!.answerIndex },
    startedAt,
    current: 0,
    ...extra,
  };
  localStorage.setItem(key, JSON.stringify(state));
  return localStorage.getItem(key);
}

function renderHome(locale: "en" | "de" = "en") {
  localStorage.setItem(LOCALE_KEY, JSON.stringify(locale));
  window.location.hash = "#/";
  return render(<App />);
}

describe("Home notice for a running mock test (EINB-31)", () => {
  it("shows a running test in English with the answered count, clock and continue link", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-29T10:00:00Z"));
    const before = seed({ startedAt: Date.now() - 5 * 60 * 1000 });
    renderHome("en");
    const notice = screen.getByText(/A mock test is running:/);
    expect(notice.textContent).toContain("A mock test is running: 1 of 33 answered, 55:00 left.");
    const link = screen.getByRole("link", { name: "Continue mock test" });
    expect(link.getAttribute("href")).toMatch(/test/);
    const grid = document.querySelector(".grid")!;
    const hero = document.querySelector(".hero")!;
    expect(hero.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(notice.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(notice.closest("[aria-live]")).toBeNull();
    expect(notice.getAttribute("aria-live")).toBeNull();
    expect(notice.getAttribute("role")).toBeNull();
    expect(localStorage.getItem(MOCK_KEY)).toBe(before);
  });

  it("shows the German running notice", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-29T10:00:00Z"));
    seed({ startedAt: Date.now() - 5 * 60 * 1000 });
    renderHome("de");
    expect(screen.getByText(/Ein Probentest läuft:/).textContent).toContain(
      "Ein Probentest läuft: 1 von 33 beantwortet, noch 55:00.",
    );
    expect(screen.getByRole("link", { name: "Probentest fortsetzen" })).toBeTruthy();
  });

  it("updates the remaining time every second without changing the saved test", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-29T10:00:00Z"));
    const before = seed({ startedAt: Date.now() });
    renderHome("en");
    expect(screen.getByText(/A mock test is running:/).textContent).toContain("60:00 left");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText(/A mock test is running:/).textContent).toContain("59:59 left");
    expect(localStorage.getItem(MOCK_KEY)).toBe(before);
  });

  it("shows the expired notice and does not finish the saved test", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-29T10:00:00Z"));
    const before = seed({ startedAt: Date.now() - MOCK_DURATION_MS - 1000 });
    renderHome("en");
    expect(screen.getByText(/Time is up for your mock test\./)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Show result" }).getAttribute("href")).toMatch(/test/);
    expect(screen.queryByText(/A mock test is running:/)).toBeNull();
    expect(localStorage.getItem(MOCK_KEY)).toBe(before);
    expect(JSON.parse(localStorage.getItem(MOCK_KEY)!).finishedAt).toBeUndefined();
  });

  it("shows the German expired notice", () => {
    seed({ startedAt: Date.now() - MOCK_DURATION_MS - 1000 });
    renderHome("de");
    expect(screen.getByText(/Die Zeit für deinen Probentest ist abgelaufen\./)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ergebnis anzeigen" })).toBeTruthy();
  });

  it("shows no notice when the saved test is finished", () => {
    const before = seed({ finishedAt: Date.now() });
    renderHome("en");
    expect(screen.queryByText(/mock test is running|Time is up/i)).toBeNull();
    expect(localStorage.getItem(MOCK_KEY)).toBe(before);
  });

  it("shows no notice when there is no saved test", () => {
    renderHome("en");
    expect(screen.queryByText(/mock test is running|Time is up/i)).toBeNull();
    expect(localStorage.getItem(MOCK_KEY)).toBeNull();
  });

  it("shows no notice when the saved test is invalid", () => {
    localStorage.setItem(MOCK_KEY, "{not json");
    renderHome("en");
    expect(screen.queryByText(/mock test is running|Time is up/i)).toBeNull();
    expect(localStorage.getItem(MOCK_KEY)).toBe("{not json");
  });

  it("shows no notice when storage throws", () => {
    const original = Storage.prototype.getItem;
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key: string) {
      if (key === MOCK_KEY || key === BERLIN_MOCK_KEY) throw new Error("blocked");
      return original.call(this, key);
    });
    renderHome("en");
    expect(screen.queryByText(/mock test is running|Time is up/i)).toBeNull();
    spy.mockRestore();
  });

  it("reads the saved test again when Home opens again", () => {
    const view = renderHome("en");
    expect(screen.queryByText(/A mock test is running:/)).toBeNull();
    view.unmount();
    seed();
    renderHome("en");
    expect(screen.getByText(/A mock test is running:/)).toBeTruthy();
  });

  it("reads the Berlin saved test when Berlin is selected", () => {
    localStorage.setItem("einb-trainer.land.v1", "Berlin");
    seed({}, BERLIN_MOCK_KEY);
    renderHome("en");
    expect(screen.getByText(/A mock test is running:/)).toBeTruthy();
  });
});
