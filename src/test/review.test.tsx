// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Router } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { AppShell } from "@/components/AppShell";
import { Home } from "@/pages/Home";
import { Review } from "@/pages/Review";
import { BERLIN_DATA, QUESTIONS } from "@/lib/questions";
import {
  composeReviewSession,
  dueQuestionsForLand,
  localDay,
  nextDueDateForLand,
  REVIEW_SIZE_KEY,
} from "@/lib/schedule";
import { emptyProgress, type Progress } from "@/lib/progress";
import { PROGRESS_KEY as PROGRESS_KEY } from "@/lib/storage";
import { LAND_KEY, LandProvider } from "@/state/LandContext";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";
import { ThemeProvider } from "@/state/ThemeContext";
import { Route, Switch } from "wouter";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const TODAY_MS = new Date("2026-12-29T12:00:00").getTime();

function makeEntry(dueDate: string, lastCorrect: boolean, wrong = lastCorrect ? 0 : 1) {
  return {
    attempts: 1,
    correct: lastCorrect ? 1 : 0,
    wrong,
    streak: lastCorrect ? 1 : 0,
    lastAnswered: TODAY_MS - 86_400_000,
    lastCorrect,
    reviewIntervalDays: 1,
    dueDate,
    scheduledOn: "2026-12-20",
    reviewStep: lastCorrect ? 0 : -1,
  };
}

function renderApp(initialPath = "/", seedProgress?: Progress, land: "Brandenburg" | "Berlin" = "Brandenburg") {
  localStorage.setItem(LAND_KEY, land);
  if (seedProgress) {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(seedProgress));
  }
  const { hook } = memoryLocation({ path: initialPath });
  return render(
    <LandProvider>
      <LocaleProvider>
        <ThemeProvider>
          <ProgressProvider>
            <Router hook={hook}>
              <AppShell>
                <Switch>
                  <Route path="/" component={Home} />
                  <Route path="/review" component={Review} />
                </Switch>
              </AppShell>
            </Router>
          </ProgressProvider>
        </ThemeProvider>
      </LocaleProvider>
    </LandProvider>,
  );
}

describe("EINB-33 due review logic", () => {
  it("orders most overdue questions first, with previously wrong before others on the same day", () => {
    const p: Progress = {
      version: 1,
      entries: {
        G1: makeEntry("2026-12-29", true, 0),
        G2: makeEntry("2026-12-29", false, 2),
        G3: makeEntry("2026-12-26", true, 0),
        G4: makeEntry("2026-12-26", false, 1),
        G5: makeEntry("2027-01-05", true, 0),
      },
    };
    const ordered = dueQuestionsForLand(QUESTIONS, p, TODAY_MS).map((q) => q.id);
    expect(ordered).toEqual(["G4", "G3", "G2", "G1"]);
    expect(nextDueDateForLand(QUESTIONS, p, TODAY_MS)).toBe("2027-01-05");
  });

  it("caps session to chosen size and adds unseen questions only when enabled", () => {
    const p: Progress = {
      version: 1,
      entries: {
        G1: makeEntry("2026-12-28", false, 1),
        G2: makeEntry("2026-12-29", true, 0),
      },
    };
    const onlyDue = composeReviewSession(QUESTIONS, p, TODAY_MS, 5, false);
    expect(onlyDue.map((q) => q.id)).toEqual(["G1", "G2"]);

    const withNew = composeReviewSession(QUESTIONS, p, TODAY_MS, 5, true);
    expect(withNew).toHaveLength(5);
    expect(withNew.slice(0, 2).map((q) => q.id)).toEqual(["G1", "G2"]);
    expect(withNew.slice(2).every((q) => !p.entries[q.id])).toBe(true);
  });

  it("excludes the other Land's state questions while keeping shared general progress", () => {
    const bbState = QUESTIONS.find((q) => q.section === "state")!;
    const beState = BERLIN_DATA.questions[0]!;
    const p: Progress = {
      version: 1,
      entries: {
        G1: makeEntry("2026-12-28", false, 1),
        [bbState.id]: makeEntry("2026-12-28", false, 1),
        [beState.id]: makeEntry("2026-12-28", false, 1),
      },
    };
    const bbDue = dueQuestionsForLand(QUESTIONS, p, TODAY_MS).map((q) => q.id);
    expect(bbDue).toContain("G1");
    expect(bbDue).toContain(bbState.id);
    expect(bbDue).not.toContain(beState.id);

    const berlinQs = [...QUESTIONS.filter((q) => q.section === "general"), ...BERLIN_DATA.questions];
    const beDue = dueQuestionsForLand(berlinQs, p, TODAY_MS).map((q) => q.id);
    expect(beDue).toContain("G1");
    expect(beDue).toContain(beState.id);
    expect(beDue).not.toContain(bbState.id);
  });
});

describe("EINB-33 Home and Review UI", () => {
  it("shows empty state and next due date on Home when nothing is due", () => {
    const futureDay = "2099-01-15";
    const p: Progress = {
      version: 1,
      entries: { G1: makeEntry(futureDay, true, 0) },
    };
    renderApp("/", p);
    expect(screen.getByTestId("due-today-count").textContent).toBe("0");
    expect(screen.getByTestId("due-today-card").textContent).toContain("15 Jan 2099");
  });

  it("shows due count on Home and updates when switching Land", () => {
    const bbState = QUESTIONS.find((q) => q.section === "state")!;
    const pastDay = localDay(Date.now() - 86_400_000);
    const p: Progress = {
      version: 1,
      entries: {
        G1: makeEntry(pastDay, false, 1),
        [bbState.id]: makeEntry(pastDay, false, 1),
      },
    };
    renderApp("/", p, "Brandenburg");
    expect(screen.getByTestId("due-today-count").textContent).toBe("2");

    const landSelect = screen.getByRole("combobox");
    fireEvent.change(landSelect, { target: { value: "Berlin" } });
    // Shared G1 stays due, Brandenburg state question is excluded
    expect(screen.getByTestId("due-today-count").textContent).toBe("1");
  });

  it("persists chosen session size (5, 10, 20) and supports keyboard navigation (1-4 and Enter)", () => {
    const pastDay = localDay(Date.now() - 86_400_000);
    const p: Progress = {
      version: 1,
      entries: {
        G1: makeEntry(pastDay, false, 1),
        G2: makeEntry(pastDay, true, 0),
      },
    };
    renderApp("/review", p);

    // Default 10
    expect(screen.getByRole("button", { name: "10 questions" }).getAttribute("aria-pressed")).toBe("true");
    // Choose 5 and verify persistence
    fireEvent.click(screen.getByRole("button", { name: "5 questions" }));
    expect(localStorage.getItem(REVIEW_SIZE_KEY)).toBe("5");

    // Start review (2 due questions)
    fireEvent.click(screen.getByRole("button", { name: "Start review (2)" }));

    // Answer first question via keyboard "1", then advance with "Enter"
    fireEvent.keyDown(window, { key: "1" });
    fireEvent.keyDown(window, { key: "Enter" });

    // Answer second question via keyboard "1", then finish with "Enter"
    fireEvent.keyDown(window, { key: "1" });
    fireEvent.keyDown(window, { key: "Enter" });

    expect(screen.getByTestId("review-end-screen")).toBeTruthy();
    expect(screen.getByTestId("review-remaining").textContent).toContain("All due questions for today are done");

    // Remount and confirm size 5 persisted
    cleanup();
    renderApp("/review", emptyProgress());
    expect(screen.getByRole("button", { name: "5 questions" }).getAttribute("aria-pressed")).toBe("true");
  });
});
