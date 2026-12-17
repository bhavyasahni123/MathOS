import { writeFileSync, mkdirSync } from "node:fs";
(async () => {
  const rows = [];
  for (const path of ["/", "/library", "/admin/login"])
    for (let run = 0; run < 5; run++) {
      const start = performance.now();
      try {
        const r = await fetch("https://math-os-topaz.vercel.app" + path, {
          signal: AbortSignal.timeout(15000),
        });
        const headersMs = performance.now() - start;
        await r.arrayBuffer();
        rows.push({
          path,
          run,
          status: r.status,
          headersMs: Math.round(headersMs),
          totalMs: Math.round(performance.now() - start),
          cache: r.headers.get("x-vercel-cache"),
        });
      } catch (e) {
        rows.push({ path, run, error: e.name, code: e.cause?.code });
      }
    }
  mkdirSync("test-results/performance", { recursive: true });
  writeFileSync(
    "test-results/performance/live.json",
    JSON.stringify(
      {
        measuredAt: new Date().toISOString(),
        method:
          "Node fetch, sequential requests from local machine, no authentication; not a Vercel server timing or Core Web Vitals measurement",
        rows,
      },
      null,
      2,
    ),
  );
  console.log(JSON.stringify(rows));
})();
