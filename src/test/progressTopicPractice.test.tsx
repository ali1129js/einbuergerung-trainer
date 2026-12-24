// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LOCALE_KEY } from "@/lib/i18n";
import { TOPIC_SLUG, practiceSet } from "@/lib/practice";
import { QUESTIONS, TOPIC_LABEL } from "@/lib/questions";
import { TOPICS } from "@/schema";
import { ProgressPage } from "@/pages/ProgressPage";
import { LocaleProvider } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";
import { ThemeProvider } from "@/state/ThemeContext";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderPage(locale: "en" | "de") {
  localStorage.setItem(LOCALE_KEY, JSON.stringify(locale));
  return render(
    <ThemeProvider>
      <LocaleProvider>
        <ProgressProvider>
          <ProgressPage />
        </ProgressProvider>
      </LocaleProvider>
    </ThemeProvider>,
  );
}

function topicCard(topic: string): HTMLElement {
  const heading = screen.getByRole("heading", { level: 3, name: topic });
  const card = heading.closest("section");
  if (!card) throw new Error(`No card for ${topic}`);
  return card;
}

describe("Progress topic practice links (EINB-23)", () => {
  it("links each topic card to its existing practice set (English)", () => {
    renderPage("en");
    for (const topic of TOPICS) {
      const link = within(topicCard(topic)).getByRole("link", {
        name: `Practise this topic: ${topic} (${TOPIC_LABEL[topic]})`,
      });
      expect(link.textContent).toBe("Practise this topic");
      expect(link.getAttribute("href")).toBe(`/practice/${TOPIC_SLUG[topic]}`);
      const set = practiceSet(TOPIC_SLUG[topic]);
      expect(set).toBeDefined();
      expect(QUESTIONS.filter((q) => set!.filter(q)).every((q) => q.topic === topic)).toBe(true);
    }
  });

  it("uses German labels", () => {
    renderPage("de");
    for (const topic of TOPICS) {
      const link = within(topicCard(topic)).getByRole("link", { name: `Thema üben: ${topic}` });
      expect(link.textContent).toBe("Thema üben");
      expect(link.getAttribute("href")).toBe(`/practice/${TOPIC_SLUG[topic]}`);
    }
    expect(screen.getAllByRole("link", { name: /^Thema üben: / })).toHaveLength(TOPICS.length);
  });
});
