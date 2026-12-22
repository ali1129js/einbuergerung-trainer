import { useCallback, useEffect, useRef, useState } from "react";
import { QUIZ_SHORTCUTS, resolveShortcutsDialogKey } from "@/lib/shortcuts";
import { useLocale } from "@/state/LocaleContext";

export function ShortcutsDialog() {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const openDialog = useCallback((opener?: HTMLElement | null) => {
    returnFocusRef.current =
      opener ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : triggerRef.current);
    setOpen(true);
  }, []);

  const closeDialog = useCallback(() => {
    setOpen(false);
    const target = returnFocusRef.current ?? triggerRef.current;
    returnFocusRef.current = null;
    if (target && target.isConnected) {
      target.focus();
    }
  }, []);

  useEffect(() => {
    if (open) {
      closeRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = resolveShortcutsDialogKey(event, open);
      if (action === "open") {
        event.preventDefault();
        openDialog();
      } else if (action === "close") {
        event.preventDefault();
        closeDialog();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, openDialog, closeDialog]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="btn"
        aria-label={t.shortcutsButton}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => openDialog(triggerRef.current)}
      >
        ?
      </button>
      {open && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.45)",
            display: "grid",
            placeItems: "center",
            zIndex: 100,
            padding: 16,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDialog();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="einb-shortcuts-title"
            className="card"
            style={{ maxWidth: 420, width: "100%", padding: 20 }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12 }}>
              <h2 id="einb-shortcuts-title" style={{ margin: 0 }}>
                {t.shortcutsTitle}
              </h2>
              <button ref={closeRef} type="button" className="btn" onClick={closeDialog}>
                {t.shortcutsClose}
              </button>
            </div>
            <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "8px 16px", margin: 0 }}>
              {QUIZ_SHORTCUTS.map((item) => (
                <div key={item.keys} style={{ display: "contents" }}>
                  <dt>
                    <kbd>{item.keys}</kbd>
                  </dt>
                  <dd style={{ margin: 0 }}>{t[item.labelKey]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </>
  );
}
