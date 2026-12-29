// Browser tests (EINB-41) for einbuergerung-trainer in real Chrome.
//
// Runs in CI as the e2e job in .github/workflows/ci.yml and locally with:
//   npm run build && npm run e2e
// Starts vite preview on the built dist/ folder and stops it on exit.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 4181;
const BASE = process.env.APP_URL ?? `http://127.0.0.1:${PORT}/`;
const SHOTS = process.env.E2E_SHOTS ?? path.join(ROOT, "e2e-screenshots");

const questionsData = JSON.parse(readFileSync(path.join(ROOT, "data", "questions.json"), "utf8"));
const berlinData = JSON.parse(readFileSync(path.join(ROOT, "data", "berlin.json"), "utf8"));

let server;
function stopServer() {
  if (server && server.exitCode === null) {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
  }
}
process.on("exit", stopServer);
process.on("SIGINT", () => process.exit(130));
process.on("SIGTERM", () => process.exit(143));

async function ensureServer() {
  if (process.env.APP_URL) return;
  server = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
    cwd: ROOT,
    detached: true,
    stdio: "ignore",
  });
  let up = false;
  for (let i = 0; i < 60 && !up; i += 1) {
    try {
      up = (await fetch(BASE)).ok;
    } catch {
      up = false;
    }
    if (!up) await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!up) {
    console.error(`vite preview did not start on ${BASE}. Run npm run build first.`);
    process.exit(1);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const failures = [];
let passed = 0;

async function newContext(browser, { theme = "khaki", width = 1280, height = 900, locale = "de" } = {}) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    reducedMotion: "reduce",
    acceptDownloads: true,
  });
  await ctx.addInitScript(({ t, loc }) => {
    try {
      if (!localStorage.getItem("einb-trainer.theme.v1")) {
        localStorage.setItem("einb-trainer.theme.v1", JSON.stringify(t));
      }
      if (!localStorage.getItem("einb-trainer.locale.v1")) {
        localStorage.setItem("einb-trainer.locale.v1", JSON.stringify(loc));
      }
    } catch {
      // ignore storage errors
    }
  }, { t: theme, loc: locale });
  return ctx;
}

async function checkNoOverflow(page, label) {
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert(
    dims.scrollWidth <= dims.innerWidth + 1,
    `${label}: horizontal overflow (${dims.scrollWidth} > ${dims.innerWidth})`
  );
}

async function runCase(browser, name, opts, fn) {
  const ctx = await newContext(browser, opts);
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (err) => pageErrors.push(String(err)));
  try {
    await fn(page, ctx);
    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join("; ")}`);
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    mkdirSync(SHOTS, { recursive: true });
    const safe = name.replace(/[^a-zA-Z0-9_-]+/g, "_");
    try {
      await page.screenshot({ path: path.join(SHOTS, `${safe}.png`), fullPage: true });
    } catch {
      // ignore screenshot failure
    }
    failures.push({ name, error: err instanceof Error ? err.message : String(err) });
    console.error(`FAIL: ${name}: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    await ctx.close();
  }
}

async function main() {
  await ensureServer();
  const executablePath = process.env.CHROME || "/usr/bin/google-chrome";
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    // 1. Practice questions, reload persistence, and official German text unchanged (light theme, 1280px)
    await runCase(browser, "practice-reload-and-official-text-light", { theme: "khaki", width: 1280, locale: "de" }, async (page) => {
      const q1 = questionsData.questions.find((q) => q.id === "G1");
      const q2 = questionsData.questions.find((q) => q.id === "G2");
      const be1 = berlinData.questions.find((q) => q.id === "BE1");
      assert(q1 && q2 && be1, "Expected fixture questions G1, G2, BE1");

      await page.goto(`${BASE}?q=G1#/practice`, { waitUntil: "networkidle" });
      const activeTheme = await page.evaluate(() => document.documentElement.dataset.theme);
      assert(activeTheme === "khaki", `Expected khaki theme, got ${activeTheme}`);
      await checkNoOverflow(page, "practice G1 light 1280");

      // Official German prompt and all 4 options must render verbatim
      const bodyText = await page.locator("main").innerText();
      assert(bodyText.includes(q1.question), "Official G1 question text was altered or missing");
      for (const opt of q1.options) {
        assert(bodyText.includes(opt), `Official G1 option missing: ${opt}`);
      }

      // Answer G1 correctly
      await page.locator(".option").nth(q1.answerIndex).click();
      // Navigate to G2 and answer it too
      await page.goto(`${BASE}?q=G2#/practice`, { waitUntil: "networkidle" });
      await page.locator(".option").nth(q2.answerIndex).click();

      // Check Home shows 2/310 seen
      await page.goto(`${BASE}#/`, { waitUntil: "networkidle" });
      await page.waitForSelector(".kpis");
      let kpiText = await page.locator(".kpis").innerText();
      assert(kpiText.includes("2/310"), `Expected 2/310 seen before reload, got: ${kpiText}`);

      // Reload and confirm progress persists
      await page.reload({ waitUntil: "networkidle" });
      await page.waitForSelector(".kpis");
      kpiText = await page.locator(".kpis").innerText();
      assert(kpiText.includes("2/310"), `Expected 2/310 seen after reload, got: ${kpiText}`);

      // Also verify an official Berlin question renders unchanged
      await page.goto(`${BASE}?q=BE1#/practice`, { waitUntil: "networkidle" });
      const beText = await page.locator("main").innerText();
      assert(beText.includes(be1.question), "Official BE1 question text was altered or missing");
    });

    // 2. Switching between Brandenburg and Berlin keeps shared progress and switches state set
    await runCase(browser, "switch-brandenburg-and-berlin", { theme: "khaki", width: 1280, locale: "de" }, async (page) => {
      await page.goto(`${BASE}?q=G1#/practice`, { waitUntil: "networkidle" });
      const q1 = questionsData.questions.find((q) => q.id === "G1");
      await page.locator(".option").nth(q1.answerIndex).click();

      await page.goto(`${BASE}#/practice`, { waitUntil: "networkidle" });
      let practiceText = await page.locator("main").innerText();
      assert(practiceText.includes("Brandenburg"), "Expected Brandenburg set when Brandenburg is selected");

      const landSelect = page.locator(".land-picker select");
      await landSelect.selectOption("Berlin");
      await page.waitForTimeout(100);
      practiceText = await page.locator("main").innerText();
      assert(practiceText.includes("Berlin"), "Expected Berlin set after switching to Berlin");

      // Home in Berlin should still show 1/310 from shared general question G1
      await page.goto(`${BASE}#/`, { waitUntil: "networkidle" });
      const kpiText = await page.locator(".kpis").innerText();
      assert(kpiText.includes("1/310"), `Expected shared progress 1/310 in Berlin, got: ${kpiText}`);

      // Switch back to Brandenburg and verify
      await landSelect.selectOption("Brandenburg");
      await page.waitForTimeout(100);
      const heroText = await page.locator(".hero").innerText();
      assert(heroText.includes("Brandenburg"), "Expected Brandenburg on Home after switching back");
    });

    // 3. Mock test with controlled clock (advance timer and finish on timeout)
    await runCase(browser, "mock-test-controlled-clock", { theme: "graphite", width: 1280, locale: "de" }, async (page) => {
      await page.clock.install({ time: new Date("2026-12-29T10:00:00Z") });
      await page.goto(`${BASE}#/test`, { waitUntil: "networkidle" });
      const activeTheme = await page.evaluate(() => document.documentElement.dataset.theme);
      assert(activeTheme === "graphite", `Expected graphite dark theme, got ${activeTheme}`);
      await checkNoOverflow(page, "mock test dark 1280");

      // Start mock test
      await page.locator("main button.btn--green").click();
      await page.waitForSelector(".timer");
      let timerText = await page.locator(".timer").innerText();
      assert(timerText.includes("60:00"), `Expected 60:00 at start, got ${timerText}`);

      // Answer first question
      await page.locator(".option").first().click();

      // Advance controlled clock by 15 minutes without ticking 900 times
      await page.clock.setSystemTime(new Date("2026-12-29T10:15:00Z"));
      await page.clock.runFor(1100);
      timerText = await page.locator(".timer").innerText();
      assert(timerText.includes("44:59") || timerText.includes("45:00"), `Expected ~45:00 after 15m, got ${timerText}`);

      // Advance controlled clock past 60 minutes so the mock test auto-finishes
      await page.clock.setSystemTime(new Date("2026-12-29T11:00:05Z"));
      await page.clock.runFor(1100);
      const resultText = await page.locator("main").innerText();
      assert(resultText.includes("/33") || resultText.includes("von 33"), `Expected mock result score out of 33, got: ${resultText.slice(0, 300)}`);
    });

    // 4. Export and import progress backup
    await runCase(browser, "backup-export-and-import", { theme: "khaki", width: 1280, locale: "de" }, async (page) => {
      // Answer G1 so we have non-empty progress
      const q1 = questionsData.questions.find((q) => q.id === "G1");
      await page.goto(`${BASE}?q=G1#/practice`, { waitUntil: "networkidle" });
      await page.locator(".option").nth(q1.answerIndex).click();

      await page.goto(`${BASE}#/progress`, { waitUntil: "networkidle" });
      const backupSection = page.locator("section[aria-labelledby='backup-h']");
      const downloadPromise = page.waitForEvent("download");
      await backupSection.locator("button").first().click();
      const download = await downloadPromise;
      const downloadPath = await download.path();
      assert(downloadPath, "Backup download produced no file path");
      const rawBackup = readFileSync(downloadPath, "utf8");
      const parsed = JSON.parse(rawBackup);
      assert(parsed && typeof parsed === "object", "Downloaded backup is not valid JSON");

      // Reset progress (accept confirm dialog)
      page.once("dialog", (d) => d.accept());
      await page.locator("button.btn--danger").click();

      await page.goto(`${BASE}#/`, { waitUntil: "networkidle" });
      let kpiText = await page.locator(".kpis").innerText();
      assert(kpiText.includes("0/310"), `Expected 0/310 after reset, got: ${kpiText}`);

      // Import the exported backup file (accept confirm dialog)
      await page.goto(`${BASE}#/progress`, { waitUntil: "networkidle" });
      page.once("dialog", (d) => d.accept());
      await page.locator("input[type='file']").setInputFiles(downloadPath);
      await page.waitForSelector("section[aria-labelledby='backup-h'] [role='status']");

      await page.goto(`${BASE}#/`, { waitUntil: "networkidle" });
      kpiText = await page.locator(".kpis").innerText();
      assert(kpiText.includes("1/310"), `Expected 1/310 after backup import, got: ${kpiText}`);
    });

    // 5. Offline loading after first visit (service worker precache)
    await runCase(browser, "offline-after-first-visit", { theme: "khaki", width: 1280, locale: "de" }, async (page, ctx) => {
      await page.goto(BASE, { waitUntil: "networkidle" });
      const swReady = await page.evaluate(async () => {
        if (!("serviceWorker" in navigator)) return false;
        const reg = await navigator.serviceWorker.ready;
        return Boolean(reg && reg.active);
      });
      assert(swReady, "Service worker did not become active on first visit");

      // Ensure controller is attached before going offline
      const hasController = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
      if (!hasController) {
        await page.reload({ waitUntil: "networkidle" });
      }

      await ctx.setOffline(true);
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForSelector(".hero h1");
      const heroTitle = await page.locator(".hero h1").innerText();
      assert(heroTitle.trim().length > 0, "Offline reload rendered an empty hero heading");

      await page.goto(`${BASE}?q=G1#/practice`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".option");
      const q1 = questionsData.questions.find((q) => q.id === "G1");
      const text = await page.locator("main").innerText();
      assert(text.includes(q1.question), "Offline practice question G1 did not render");
      await ctx.setOffline(false);
    });

    // 6. Dark theme at 1280px and mobile 390px overflow check across routes
    await runCase(browser, "dark-1280-and-mobile-390-overflow", { theme: "graphite", width: 390, height: 844, locale: "de" }, async (page) => {
      for (const route of ["#/", "#/practice", "#/test", "#/progress"]) {
        await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
        await checkNoOverflow(page, `dark 390 ${route}`);
      }
      await page.setViewportSize({ width: 1280, height: 900 });
      for (const route of ["#/", "#/practice", "#/progress"]) {
        await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
        await checkNoOverflow(page, `dark 1280 ${route}`);
      }
    });
  } finally {
    await browser.close();
    stopServer();
  }

  console.log(`Summary: ${passed} passed, ${failures.length} failed`);
  if (failures.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  stopServer();
  process.exit(1);
});
