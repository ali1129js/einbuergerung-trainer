// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuestionView } from "../src/components/QuestionView";
import { QUESTIONS } from "../src/lib/questions";
import { LocaleProvider } from "../src/state/LocaleContext";
import { LOCALE_KEY } from "../src/lib/i18n";
import { memoryKV } from "../src/lib/storage";

afterEach(() => {
  cleanup();
});

const sampleQ = QUESTIONS[0]!;

describe("QuestionView keyboard shortcuts (EINB-11)", () => {
  it("picks options with keys 1-4 and advances with Enter", () => {
    const onSelect = vi.fn();
    const onNext = vi.fn();
    render(
      <LocaleProvider kv={memoryKV()}>
        <QuestionView q={sampleQ} selected={undefined} reveal={false} onSelect={onSelect} onNext={onNext} />
      </LocaleProvider>,
    );

    expect(screen.getByText(/Keys 1-4 pick an answer/i)).toBeTruthy();

    fireEvent.keyDown(window, { key: "2" });
    expect(onSelect).toHaveBeenCalledWith(1);

    fireEvent.keyDown(window, { key: "Enter" });
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("ignores modifier keys, typing inside inputs, and selection after reveal", () => {
    const onSelect = vi.fn();
    const onNext = vi.fn();
    const { rerender } = render(
      <LocaleProvider kv={memoryKV()}>
        <div>
          <input aria-label="note" />
          <QuestionView q={sampleQ} selected={undefined} reveal={false} onSelect={onSelect} onNext={onNext} />
        </div>
      </LocaleProvider>,
    );

    fireEvent.keyDown(window, { key: "1", ctrlKey: true });
    fireEvent.keyDown(window, { key: "1", metaKey: true });
    fireEvent.keyDown(window, { key: "1", altKey: true });
    expect(onSelect).not.toHaveBeenCalled();

    const input = screen.getByLabelText("note");
    fireEvent.keyDown(input, { key: "1" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onNext).not.toHaveBeenCalled();

    rerender(
      <LocaleProvider kv={memoryKV()}>
        <QuestionView q={sampleQ} selected={0} reveal={true} onSelect={onSelect} onNext={onNext} />
      </LocaleProvider>,
    );
    fireEvent.keyDown(window, { key: "3" });
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "Enter" });
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("shows German shortcut hint when locale is de", () => {
    const kv = memoryKV();
    kv.setItem(LOCALE_KEY, JSON.stringify("de"));
    render(
      <LocaleProvider kv={kv}>
        <QuestionView q={sampleQ} selected={undefined} reveal={false} onSelect={vi.fn()} onNext={vi.fn()} />
      </LocaleProvider>,
    );
    expect(screen.getByText(/Tasten 1-4 wählen eine Antwort/i)).toBeTruthy();
  });
});
