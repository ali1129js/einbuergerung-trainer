// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { App } from "@/App";
import { parseProgressBackup, serializeProgressBackup } from "@/lib/backup";
import { composeMockTest } from "@/lib/mockTest";
import { loadMock, MOCK_KEY, mockKey } from "@/lib/mockStore";
import { emptyProgress, recordAnswer } from "@/lib/progress";
import { BERLIN_DATA, BY_ID, QUESTIONS, questionsForLand } from "@/lib/questions";
import { browserKV, loadProgress, PROGRESS_KEY } from "@/lib/storage";
import { LAND_KEY } from "@/state/LandContext";
import { STRINGS } from "@/lib/i18n";

window.scrollTo = () => {};

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "#/";
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

// Answers as published by both answer sources, in the order of the BAMF PDF (07.05.2025).
const EXPECTED = [
  "Bild 4",
  "Pankow",
  "5",
  "16",
  "weiß-rot",
  "bei der Landeszentrale für politische Bildung",
  "Berlin",
  "4",
  "Regierende Bürgermeisterin/Regierender Bürgermeister",
  "Senatorin/Senator für Außenbeziehungen",
];

function seedProgress() {
  let p = recordAnswer(emptyProgress(), "BB1", false, 1000);
  p = recordAnswer(p, "BB2", true, 1001);
  p = recordAnswer(p, "G1", true, 1002);
  const raw = JSON.stringify(p);
  localStorage.setItem(PROGRESS_KEY, raw);
  return raw;
}

function choose(land: string) {
  fireEvent.change(screen.getByRole("combobox", { name: "State" }), { target: { value: land } });
}

describe("Berlin pack data (EINB-07)", () => {
  it("contains the ten official Berlin questions with two agreeing sources", () => {
    const qs = BERLIN_DATA.questions;
    expect(qs.map((q) => q.id)).toEqual(EXPECTED.map((_, i) => "BE" + (i + 1)));
    expect(qs.map((q) => q.options[q.answerIndex])).toEqual(EXPECTED);
    qs.forEach((q, i) => {
      expect(q.section).toBe("state");
      expect(q.state).toBe("Berlin");
      expect(q.officialNumber).toBe(i + 1);
      expect(q.catalogNumber).toBe(301 + i);
      expect(q.verified).toBe(true);
      expect(new Set(q.options).size).toBe(4);
      const agreeing = q.sources.filter((s) => s.answerIndex === q.answerIndex);
      expect(new Set(agreeing.map((s) => s.name)).size).toBeGreaterThanOrEqual(2);
      for (const k of ["why", "trap", "trick"] as const) {
        expect(q.explanation?.[k]?.length ?? 0).toBeGreaterThan(10);
        expect(q.explanation?.[k]).not.toMatch(/[\u2013\u2014]/);
      }
    });
  });

  it("uses the official pictures for the coat of arms and the map", () => {
    const withImages = BERLIN_DATA.questions.filter((q) => q.image);
    expect(withImages.map((q) => q.id)).toEqual(["BE1", "BE8"]);
    for (const q of withImages) {
      expect(existsSync(join(process.cwd(), "public", q.image!))).toBe(true);
      expect(q.imageCredit).toContain("BAMF");
    }
  });

  it("builds each Land from the same 300 general questions and only its own state questions", () => {
    for (const land of ["Brandenburg", "Berlin"] as const) {
      const qs = questionsForLand(land);
      expect(qs).toHaveLength(310);
      expect(qs.filter((q) => q.section === "general")).toEqual(QUESTIONS.filter((q) => q.section === "general"));
      expect(qs.filter((q) => q.section === "state").every((q) => q.state === land)).toBe(true);
      const mock = composeMockTest(qs, () => 0.42).map((id) => BY_ID.get(id)!);
      expect(mock).toHaveLength(33);
      expect(mock.filter((q) => q.section === "state").map((q) => q.state)).toEqual([land, land, land]);
    }
  });
});

describe("Land picker (EINB-07)", () => {
  it("defaults to Brandenburg and switching keeps saved progress untouched", () => {
    const raw = seedProgress();
    render(<App />);
    const picker = screen.getByRole("combobox", { name: "State" }) as HTMLSelectElement;
    expect(picker.value).toBe("Brandenburg");
    choose("Berlin");
    expect(localStorage.getItem(LAND_KEY)).toBe("Berlin");
    expect(localStorage.getItem(PROGRESS_KEY)).toBe(raw);
    expect(screen.getByText(/300 general \+ 10 Berlin/)).toBeTruthy();
    cleanup();
    render(<App />);
    expect((screen.getByRole("combobox", { name: "State" }) as HTMLSelectElement).value).toBe("Berlin");
    choose("Brandenburg");
    expect(localStorage.getItem(PROGRESS_KEY)).toBe(raw);
  });

  it("practises Berlin questions and saves them beside Brandenburg progress", () => {
    seedProgress();
    const before = loadProgress(browserKV()).progress;
    localStorage.setItem(LAND_KEY, "Berlin");
    window.location.hash = "#/practice";
    render(<App />);
    expect(screen.getByText("Berlin (10 state questions)")).toBeTruthy();
    expect(screen.queryByText("Brandenburg (10 state questions)")).toBeNull();
    fireEvent.click(screen.getByText("Berlin (10 state questions)"));
    const q = BERLIN_DATA.questions.find((item) => screen.queryByText(item.question))!;
    expect(q).toBeDefined();
    const wrong = (q.answerIndex + 1) % 4;
    fireEvent.click(screen.getByRole("button", { name: new RegExp(escapeRegExp(q.options[wrong]!)) }));
    const after = loadProgress(browserKV()).progress;
    expect(after.entries[q.id]?.wrong).toBe(1);
    for (const id of Object.keys(before.entries)) expect(after.entries[id]).toEqual(before.entries[id]);
    const backup = parseProgressBackup(serializeProgressBackup(after, new Date()));
    expect(backup.ok).toBe(true);
    if (backup.ok) expect(backup.progress).toEqual(after);
  });

  it("shows only the selected Land's weak questions", () => {
    let p = recordAnswer(emptyProgress(), "BB1", false, 1000);
    p = recordAnswer(p, "BE2", false, 1001);
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
    window.location.hash = "#/weak";
    render(<App />);
    expect(screen.getByText(BY_ID.get("BB1")!.question)).toBeTruthy();
    expect(screen.queryByText(BY_ID.get("BE2")!.question)).toBeNull();
    choose("Berlin");
    expect(screen.queryByText(BY_ID.get("BB1")!.question)).toBeNull();
    expect(screen.getByText(BY_ID.get("BE2")!.question)).toBeTruthy();
  });

  it("keeps a separate mock test for each Land", () => {
    const ids = composeMockTest(QUESTIONS, () => 0.42);
    const saved = JSON.stringify({ ids, answers: {}, startedAt: Date.now(), current: 0 });
    localStorage.setItem(MOCK_KEY, saved);
    window.location.hash = "#/test";
    render(<App />);
    choose("Berlin");
    fireEvent.click(screen.getByRole("button", { name: STRINGS.en.startMock }));
    const berlin = loadMock(browserKV(), mockKey("Berlin"))!;
    expect(berlin.ids.filter((id) => id.startsWith("BE"))).toHaveLength(3);
    expect(berlin.ids.some((id) => id.startsWith("BB"))).toBe(false);
    expect(localStorage.getItem(MOCK_KEY)).toBe(saved);
    choose("Brandenburg");
    expect(localStorage.getItem(MOCK_KEY)).toBe(saved);
  });

  it("falls back to Brandenburg for an unknown saved choice", () => {
    localStorage.setItem(LAND_KEY, "Unknown");
    render(<App />);
    expect((screen.getByRole("combobox", { name: "State" }) as HTMLSelectElement).value).toBe("Brandenburg");
  });

  it("labels the picker in German", () => {
    localStorage.setItem("einb-trainer.locale.v1", JSON.stringify("de"));
    render(<App />);
    expect(screen.getByRole("combobox", { name: "Bundesland" })).toBeTruthy();
  });
});

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^$|()[\]{}\\]/g, "\\$&");
}
