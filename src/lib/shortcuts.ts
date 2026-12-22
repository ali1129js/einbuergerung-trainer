import type { UIStrings } from "./i18n";

export interface QuizShortcutEntry {
  keys: string;
  labelKey: keyof Pick<
    UIStrings,
    "shortcutAnswer" | "shortcutNext" | "shortcutHelp" | "shortcutClose"
  >;
}

export const QUIZ_SHORTCUTS: readonly QuizShortcutEntry[] = [
  { keys: "1–4", labelKey: "shortcutAnswer" },
  { keys: "Enter", labelKey: "shortcutNext" },
  { keys: "?", labelKey: "shortcutHelp" },
  { keys: "Esc", labelKey: "shortcutClose" },
];

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function resolveShortcutsDialogKey(
  event: {
    key: string;
    ctrlKey?: boolean;
    metaKey?: boolean;
    altKey?: boolean;
    defaultPrevented?: boolean;
    target: EventTarget | null;
  },
  isOpen: boolean,
): "open" | "close" | null {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === "Escape") return isOpen ? "close" : null;
  if (isTypingTarget(event.target)) return null;
  if (event.key === "?") return isOpen ? "close" : "open";
  return null;
}
