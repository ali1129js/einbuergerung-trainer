// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Router } from "wouter";
import {
  buildWeakRows,
  compareQuestionIds,
  filterAndSortWeakRows,
  isWeakTopicFilter,
  normalizeSearch,
  type WeakRow,
} from "@/lib/weakFilter";
import { TOPICS } from "@/schema";
import { emptyProgress, recordAnswer, weakIds } from "@/lib/progress";
import { saveProgress, browserKV } from "@/lib/storage";
import { BY_ID, QUESTIONS } from "@/lib/questions";
import { WeakList } from "@/pages/Weak";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const rows: WeakRow[] = [
  { id: "G10", text: "Wie heißt die Hauptstadt von Deutschland?", wrong: 1, topic: "Politik/Demokratie" },
  { id: "G2", text: "Welche Farben hat die deutsche Flagge?", wrong: 3, topic: "Gesellschaft" },
  { id: "BB1", text: "Wie heißt die Hauptstadt von Berlin?", wrong: 3, topic: "Bundesländer" },
  { id: "G1", text: "Übung macht den Meister", wrong: 2, topic: "Politik/Demokratie" },
];

describe("weakFilter (EINB-20)", () => {
  it("normalizes case and accents", () => {
    expect(normalizeSearch("  ÜBUNG ")).toBe("ubung");
  });

  it("searches by id or question text, all words must match", () => {
    expect(filterAndSortWeakRows(rows, "g2", "default").map((r) => r.id)).toEqual(["G2"]);
    expect(filterAndSortWeakRows(rows, "hauptstadt", "default").map((r) => r.id)).toEqual(["G10", "BB1"]);
    expect(filterAndSortWeakRows(rows, "hauptstadt berlin", "default").map((r) => r.id)).toEqual(["BB1"]);
    expect(filterAndSortWeakRows(rows, "ubung", "default").map((r) => r.id)).toEqual(["G1"]);
    expect(filterAndSortWeakRows(rows, "   ", "default")).toHaveLength(4);
  });

  it("sorts by misses (ties by question number) and by natural question number", () => {
    expect(filterAndSortWeakRows(rows, "", "misses").map((r) => r.id)).toEqual(["BB1", "G2", "G1", "G10"]);
    expect(filterAndSortWeakRows(rows, "", "number").map((r) => r.id)).toEqual(["BB1", "G1", "G2", "G10"]);
    expect(filterAndSortWeakRows(rows, "", "default").map((r) => r.id)).toEqual(rows.map((r) => r.id));
    expect(compareQuestionIds("G9", "G10")).toBeLessThan(0);
  });

  it("builds rows from real questions and skips unknown ids", () => {
    const q = QUESTIONS[0]!;
    const built = buildWeakRows([q.id, "G999"], BY_ID, () => 2);
    expect(built).toEqual([{ id: q.id, text: q.question, wrong: 2, topic: q.topic }]);
  });
});

describe("WeakList search and sort (EINB-20)", () => {
  function seed() {
    let p = emptyProgress();
    for (const q of QUESTIONS.slice(0, 4)) {
      p = recordAnswer(p, q.id, false, 1000);
    }
    saveProgress(browserKV(), p);
    return weakIds(p);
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

  const shownIds = () =>
    screen
      .getAllByRole("row")
      .slice(1)
      .map((tr) => within(tr).getAllByRole("cell")[0]?.querySelector(".badge")?.textContent ?? "");

  it("filters and sorts the table in English", () => {
    const ids = seed();
    expect(ids.length).toBe(4);
    renderWeak("en");
    expect(screen.getByTestId("weak-shown").textContent).toBe("4 of 4 shown");

    const target = ids[2]!;
    fireEvent.change(screen.getByRole("searchbox", { name: "Search weak questions" }), { target: { value: target } });
    expect(shownIds()).toEqual([target]);
    expect(screen.getByTestId("weak-shown").textContent).toBe("1 of 4 shown");

    fireEvent.change(screen.getByRole("searchbox", { name: "Search weak questions" }), {
      target: { value: "zzzz-no-match" },
    });
    expect(screen.getByText("No weak question matches your search.")).toBeTruthy();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search weak questions" }), { target: { value: "" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Sort by" }), { target: { value: "number" } });
    const byNumber = [...ids].sort(compareQuestionIds);
    expect(shownIds()).toEqual(byNumber);
  });

  it("shows German labels", () => {
    seed();
    renderWeak("de");
    expect(screen.getByRole("searchbox", { name: "Schwachstellen durchsuchen" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Sortieren nach" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Meiste Fehler zuerst" })).toBeTruthy();
    expect(screen.getByTestId("weak-shown").textContent).toBe("4 von 4 angezeigt");
  });
});

describe("weakFilter topic filter (EINB-21)", () => {
  it("keeps only rows of the chosen topic, or all rows for all", () => {
    expect(filterAndSortWeakRows(rows, "", "default", "Politik/Demokratie").map((r) => r.id)).toEqual(["G10", "G1"]);
    expect(filterAndSortWeakRows(rows, "", "default", "Bundesländer").map((r) => r.id)).toEqual(["BB1"]);
    expect(filterAndSortWeakRows(rows, "", "default", "all")).toHaveLength(4);
    expect(filterAndSortWeakRows(rows, "", "default", "Europa")).toEqual([]);
  });

  it("works together with search and sort", () => {
    expect(filterAndSortWeakRows(rows, "hauptstadt", "default", "Politik/Demokratie").map((r) => r.id)).toEqual(["G10"]);
    expect(filterAndSortWeakRows(rows, "", "number", "Politik/Demokratie").map((r) => r.id)).toEqual(["G1", "G10"]);
    expect(filterAndSortWeakRows(rows, "", "misses", "Politik/Demokratie").map((r) => r.id)).toEqual(["G1", "G10"]);
  });

  it("accepts only all or one of the 8 topics", () => {
    expect(isWeakTopicFilter("all")).toBe(true);
    expect(isWeakTopicFilter("Bundesländer")).toBe(true);
    expect(isWeakTopicFilter("Sport")).toBe(false);
    expect(TOPICS).toHaveLength(8);
  });
});

describe("WeakList topic filter (EINB-21)", () => {
  function seed() {
    let p = emptyProgress();
    for (const q of QUESTIONS.slice(0, 4)) {
      p = recordAnswer(p, q.id, false, 1000);
    }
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

  const shownIds = () =>
    screen
      .queryAllByRole("row")
      .slice(1)
      .map((tr) => within(tr).getAllByRole("cell")[0]?.querySelector(".badge")?.textContent ?? "");

  it("filters the table by topic together with search and sort (English)", () => {
    seed();
    renderWeak("en");
    const topicSelect = screen.getByRole("combobox", { name: "Topic" }) as HTMLSelectElement;
    expect(topicSelect.value).toBe("all");
    expect(within(topicSelect).getAllByRole("option")).toHaveLength(9);

    fireEvent.change(topicSelect, { target: { value: "Recht" } });
    expect(shownIds().sort()).toEqual(["G3", "G4"]);
    expect(screen.getByTestId("weak-shown").textContent).toBe("2 of 4 shown");

    fireEvent.change(screen.getByRole("combobox", { name: "Sort by" }), { target: { value: "number" } });
    expect(shownIds()).toEqual(["G3", "G4"]);

    fireEvent.change(topicSelect, { target: { value: "Geschichte" } });
    expect(shownIds()).toEqual([]);
    expect(screen.getByText("No weak question matches your search.")).toBeTruthy();

    fireEvent.change(topicSelect, { target: { value: "all" } });
    expect(shownIds()).toHaveLength(4);
  });

  it("shows German topic labels", () => {
    seed();
    renderWeak("de");
    const topicSelect = screen.getByRole("combobox", { name: "Thema" });
    expect(within(topicSelect).getByRole("option", { name: "Alle Themen" })).toBeTruthy();
    expect(within(topicSelect).getByRole("option", { name: "Bundesländer" })).toBeTruthy();
    fireEvent.change(topicSelect, { target: { value: "Recht" } });
    expect(shownIds().sort()).toEqual(["G3", "G4"]);
  });

  it("shows English topic labels", () => {
    seed();
    renderWeak("en");
    const topicSelect = screen.getByRole("combobox", { name: "Topic" });
    expect(within(topicSelect).getByRole("option", { name: "Federal states & Brandenburg" })).toBeTruthy();
  });
});
