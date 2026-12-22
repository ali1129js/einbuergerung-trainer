// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { saveLocale } from "@/lib/i18n";
import { browserKV } from "@/lib/storage";

describe("EINB-14 print view of progress stats", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.location.hash = "";
    localStorage.clear();
  });

  it("renders Drucken in DE and calls window.print()", () => {
    saveLocale(browserKV(), "de");
    window.location.hash = "#/progress";
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Drucken" }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("renders Print in EN and calls window.print()", () => {
    saveLocale(browserKV(), "en");
    window.location.hash = "#/progress";
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Print" }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("includes @media print rules hiding nav and controls", () => {
    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    expect(css).toContain("@media print");
    expect(css).toContain(".print-hide");
  });
});
