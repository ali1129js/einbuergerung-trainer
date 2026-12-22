// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { saveLocale } from "@/lib/i18n";
import { isTypingTarget, QUIZ_SHORTCUTS, resolveShortcutsDialogKey } from "@/lib/shortcuts";
import { LocaleProvider } from "@/state/LocaleContext";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("einbuergerung shortcuts helper", () => {
  it("lists all quiz shortcuts and resolves ? and Escape", () => {
    expect(QUIZ_SHORTCUTS.map((s) => s.keys)).toEqual(["1–4", "Enter", "?", "Esc"]);
    expect(resolveShortcutsDialogKey({ key: "?", target: document.body }, false)).toBe("open");
    expect(resolveShortcutsDialogKey({ key: "?", target: document.body }, true)).toBe("close");
    expect(resolveShortcutsDialogKey({ key: "Escape", target: document.body }, true)).toBe("close");
    expect(resolveShortcutsDialogKey({ key: "Escape", target: document.body }, false)).toBeNull();
  });

  it("ignores ? inside editable elements", () => {
    const input = document.createElement("input");
    expect(isTypingTarget(input)).toBe(true);
    expect(resolveShortcutsDialogKey({ key: "?", target: input }, false)).toBeNull();
  });
});

describe("ShortcutsDialog UI (EN & DE)", () => {
  it("opens on ? and closes on Escape returning focus in EN", () => {
    render(
      <LocaleProvider>
        <ShortcutsDialog />
      </LocaleProvider>,
    );
    const btn = screen.getByRole("button", { name: "Keyboard shortcuts (?)" });
    btn.focus();
    fireEvent.keyDown(window, { key: "?" });
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(btn);
  });

  it("renders DE labels when locale is de", () => {
    saveLocale(window.localStorage, "de");
    render(
      <LocaleProvider>
        <ShortcutsDialog />
      </LocaleProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Tastenkürzel (?)" }));
    expect(screen.getByRole("dialog", { name: "Tastenkürzel" })).toBeTruthy();
  });
});
