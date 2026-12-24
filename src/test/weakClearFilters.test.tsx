// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Router } from "wouter";
import { emptyProgress, recordAnswer } from "@/lib/progress";
import { saveProgress, browserKV } from "@/lib/storage";
import { QUESTIONS } from "@/lib/questions";
import { WeakList } from "@/pages/Weak";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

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

describe("WeakList clear filters (EINB-24)", () => {
  it("is hidden while search, topic and sort are at their defaults", () => {
    seed();
    renderWeak("en");
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  it("appears when the search differs, resets it, updates the shown count and focuses the search field", () => {
    seed();
    renderWeak("en");
    const search = screen.getByRole("searchbox", { name: "Search weak questions" }) as HTMLInputElement;
    fireEvent.change(search, { target: { value: "zzzz-no-match" } });
    expect(screen.getByTestId("weak-shown").textContent).toBe("0 of 4 shown");

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(search.value).toBe("");
    expect(screen.getByTestId("weak-shown").textContent).toBe("4 of 4 shown");
    expect(document.activeElement).toBe(search);
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  it("appears when the topic differs and resets the topic", () => {
    seed();
    renderWeak("en");
    const topic = screen.getByRole("combobox", { name: "Topic" }) as HTMLSelectElement;
    fireEvent.change(topic, { target: { value: "Recht" } });
    expect(shownIds().sort()).toEqual(["G3", "G4"]);

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(topic.value).toBe("all");
    expect(shownIds()).toHaveLength(4);
    expect(screen.getByTestId("weak-shown").textContent).toBe("4 of 4 shown");
    expect(document.activeElement).toBe(screen.getByRole("searchbox", { name: "Search weak questions" }));
  });

  it("appears when only the sort differs and resets the sort", () => {
    seed();
    renderWeak("en");
    const sort = screen.getByRole("combobox", { name: "Sort by" }) as HTMLSelectElement;
    const before = shownIds();
    fireEvent.change(sort, { target: { value: "number" } });

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(sort.value).toBe("default");
    expect(shownIds()).toEqual(before);
    expect(document.activeElement).toBe(screen.getByRole("searchbox", { name: "Search weak questions" }));
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  it("resets all three at once", () => {
    seed();
    renderWeak("en");
    const search = screen.getByRole("searchbox", { name: "Search weak questions" }) as HTMLInputElement;
    const topic = screen.getByRole("combobox", { name: "Topic" }) as HTMLSelectElement;
    const sort = screen.getByRole("combobox", { name: "Sort by" }) as HTMLSelectElement;
    fireEvent.change(search, { target: { value: "a" } });
    fireEvent.change(topic, { target: { value: "Recht" } });
    fireEvent.change(sort, { target: { value: "misses" } });

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(search.value).toBe("");
    expect(topic.value).toBe("all");
    expect(sort.value).toBe("default");
    expect(shownIds()).toHaveLength(4);
    expect(document.activeElement).toBe(search);
  });

  it("shows the German label", () => {
    seed();
    renderWeak("de");
    fireEvent.change(screen.getByRole("combobox", { name: "Thema" }), { target: { value: "Recht" } });
    fireEvent.click(screen.getByRole("button", { name: "Filter zurücksetzen" }));
    expect((screen.getByRole("combobox", { name: "Thema" }) as HTMLSelectElement).value).toBe("all");
    expect(document.activeElement).toBe(screen.getByRole("searchbox", { name: "Schwachstellen durchsuchen" }));
  });
});
