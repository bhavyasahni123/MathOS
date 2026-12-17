import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
(async () => {
  const label = process.argv[2] || "current";
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const results = {
    label,
    time: new Date().toISOString(),
    environment:
      "Local production build; Chrome headless; unthrottled; fresh browser context per run; server warm; no database configuration",
    runs: [],
  };
  for (const width of [1440, 390])
    for (const path of ["/", "/admin/login"]) {
      for (let run = 0; run < 5; run++) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
        });
        const page = await context.newPage();
        await page.addInitScript(() => {
          window.__metrics = { lcp: 0, cls: 0 };
          new PerformanceObserver((list) => {
            for (const e of list.getEntries())
              window.__metrics.lcp = e.startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver((list) => {
            for (const e of list.getEntries())
              if (!e.hadRecentInput) window.__metrics.cls += e.value;
          }).observe({ type: "layout-shift", buffered: true });
        });
        const response = await page.goto("http://localhost:3000" + path, {
          waitUntil: "load",
        });
        await page.waitForTimeout(1200);
        const sample = await page.evaluate(() => {
          const n = performance.getEntriesByType("navigation")[0];
          return {
            ttfb: n.responseStart - n.requestStart,
            fcp: performance.getEntriesByName("first-contentful-paint")[0]
              ?.startTime,
            lcp: window.__metrics.lcp,
            cls: window.__metrics.cls,
            jsBytes: performance
              .getEntriesByType("resource")
              .filter((r) => r.name.endsWith(".js"))
              .reduce((s, r) => s + r.encodedBodySize, 0),
          };
        });
        results.runs.push({
          path,
          width,
          run,
          status: response.status(),
          ...sample,
        });
        await context.close();
      }
      console.log("Measured", path, "at", width);
    }
  const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
  results.summary = [];
  for (const width of [1440, 390])
    for (const path of ["/", "/admin/login"]) {
      const runs = results.runs.filter(
        (r) => r.path === path && r.width === width,
      );
      results.summary.push({
        path,
        width,
        ttfbMs: Math.round(median(runs.map((r) => r.ttfb))),
        lcpMs: Math.round(median(runs.map((r) => r.lcp))),
        fcpMs: Math.round(median(runs.map((r) => r.fcp))),
        cls: median(runs.map((r) => r.cls)),
        jsKiB: Math.round(median(runs.map((r) => r.jsBytes)) / 1024),
      });
    }
  await browser.close();
  if (process.argv.includes("--live")) {
    results.live = [];
    for (const path of ["/", "/library", "/admin/login"])
      for (let run = 0; run < 5; run++) {
        const start = performance.now();
        try {
          const r = await fetch("https://math-os-topaz.vercel.app" + path, {
            signal: AbortSignal.timeout(15000),
          });
          const headersMs = performance.now() - start;
          await r.arrayBuffer();
          results.live.push({
            path,
            run,
            status: r.status,
            headersMs: Math.round(headersMs),
            totalMs: Math.round(performance.now() - start),
            cache: r.headers.get("x-vercel-cache"),
          });
        } catch (e) {
          results.live.push({ path, run, error: e.name });
        }
      }
  }
  mkdirSync("test-results/performance", { recursive: true });
  writeFileSync(
    "test-results/performance/" + label + ".json",
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results.summary));
  if (results.live)
    console.log("Live HTTP samples:", JSON.stringify(results.live));
})();
