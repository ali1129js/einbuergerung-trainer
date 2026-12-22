// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { App } from "@/App";
import { LOCALE_KEY, type Locale } from "@/lib/i18n";

const AXE_OPTIONS = {
  rules: {
    "color-contrast": { enabled: false },
  },
};

function renderRoute(hash: string, locale: Locale) {
  localStorage.clear();
  localStorage.setItem(LOCALE_KEY, locale);
  window.location.hash = hash;
  return render(<App />);
}

describe("EINB-13 vitest-axe accessibility", () => {
  afterEach(() => {
    cleanup();
    window.location.hash = "";
    localStorage.clear();
  });

  const routes: [string, string][] = [
    ["Home", "#/"],
    ["Practice", "#/practice"],
    ["MockTest", "#/test"],
    ["Weak", "#/weak"],
    ["ProgressPage", "#/progress"],
  ];

  for (const locale of ["de", "en"] as const) {
    for (const [name, hash] of routes) {
      it(`has no axe violations on ${name} (${locale.toUpperCase()})`, async () => {
        const { container } = renderRoute(hash, locale);
        const results = await axe(container, AXE_OPTIONS);
        expect(results.violations).toEqual([]);
      });
    }
  }
});
