#!/usr/bin/env node
// Accessibility pass with a pinned LOCAL axe-core (never a CDN), on our own build.
//   node tools/a11y.mjs --serve out --pages /,/about,/contact
//   node tools/a11y.mjs http://localhost:3000 --pages /
// Serious or critical violations -> exit 1. JSON: .cms/checks/a11y-<route>-<width>.json
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { checkUrl, isLoopbackHost } from "./lib/guard.mjs";
import { launchBrowser, hardenedContext } from "./lib/browser.mjs";
import { pageSlug, writeJsonInside } from "./lib/paths.mjs";

const OUT = path.join(".cms", "checks");
export const WIDTHS = [390, 1440];

/**
 * Wait until nothing on the page is still animating.
 *
 * axe used to run the moment `load` fired, in the middle of the reveal, so a heading that fades in was
 * sampled at opacity 0.3 and reported as a colour-contrast violation — a failure of timing, not of the
 * design. Two things fix it: the context emulates **reduced motion**, which the shared reveal wrapper
 * is required to honour by doing nothing at all, and this waits out any animation that ignores the
 * media query. An infinite animation never finishes, so the wait is capped.
 */
export async function settle(page, budgetMs = 4000) {
  await page.evaluate(async (budget) => {
    const running = document.getAnimations().map((a) => a.finished.catch(() => {}));
    await Promise.race([Promise.all(running), new Promise((r) => setTimeout(r, budget))]);
  }, budgetMs).catch(() => { /* page closed or no Web Animations */ });
  await page.waitForTimeout(250);
}

export async function runA11y(base, pages) {
  const v = checkUrl(base, { allowLoopback: true });
  if (!v.ok || !isLoopbackHost(v.url.hostname)) throw new Error("a11y runs on our own build at localhost only");
  let axePath;
  try { axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js"); }
  catch { throw new Error("axe-core is not installed: cd tools, then npm ci --ignore-scripts"); }

  const { browser } = await launchBrowser({ channel: process.env.CAPTURE_CHANNEL || "chromium" });
  const results = {};
  try {
    for (const width of WIDTHS) {
      // reducedMotion: the reveal wrapper must do nothing when it is on, so text is at its final
      // opacity when axe samples contrast.
      const { context } = await hardenedContext(browser, { width, height: width < 768 ? 844 : 900, allowLoopback: true, origin: v.url.origin, reducedMotion: "reduce" });
      try {
        for (const p of pages) {
          const page = await context.newPage();
          try {
            await page.goto(new URL(p, v.url.origin).toString(), { waitUntil: "load", timeout: 45000 });
            await settle(page);
            await page.addScriptTag({ path: axePath });
            const violations = await page.evaluate(async () => (await window.axe.run()).violations.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.length, help: x.help })));
            results[`${pageSlug(p)}@${width}`] = violations;
            writeJsonInside(process.cwd(), path.join(OUT, `a11y-${pageSlug(p)}-${width}.json`), violations);
          } finally { await page.close().catch(() => {}); }
        }
      } finally { await context.close().catch(() => {}); }
    }
  } finally { await browser.close().catch(() => {}); }
  return results;
}

export function render(results) {
  const rank = { critical: 0, serious: 1, moderate: 2, minor: 3 };
  const all = Object.entries(results).flatMap(([k, list]) => list.map((x) => ({ k, ...x }))).sort((a, b) => (rank[a.impact] ?? 4) - (rank[b.impact] ?? 4));
  const serious = all.filter((x) => x.impact === "serious" || x.impact === "critical").length;
  const L = [];
  for (const x of all.slice(0, 12)) L.push(`${x.k}  ${x.impact || "-"}  ${x.id} (${x.nodes} nodes) — ${x.help}`.slice(0, 180));
  if (all.length > 12) L.push(`… ${all.length - 12} more in ${OUT}/a11y-*.json`);
  L.push("axe ran with reduced motion on, after animations settled — a fade-in is never a contrast failure.");
  L.push(serious ? `${serious} serious/critical — BLOCKER. Next: /fix each, then re-run.` : "No serious or critical violations. Next: continue /test.");
  return { text: L.join("\n"), serious };
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const argv = process.argv.slice(2);
  const pages = argv.includes("--pages") ? argv[argv.indexOf("--pages") + 1].split(",").map((p) => p.trim()).filter(Boolean) : ["/"];
  (async () => {
    let srv = null;
    try {
      let base = argv[0] && !argv[0].startsWith("--") ? argv[0] : "http://localhost:3000";
      if (argv.includes("--serve")) {
        const dir = argv[argv.indexOf("--serve") + 1];
        if (!dir || dir.startsWith("--")) throw new Error("usage: node tools/a11y.mjs --serve out --pages /,/about");
        const { serveStatic } = await import("./lib/serve.mjs"); srv = await serveStatic(dir); base = srv.url;
      }
      const r = render(await runA11y(base, pages));
      console.log(r.text);
      process.exitCode = r.serious ? 1 : 0;
    } catch (e) { console.error(`a11y: ${String(e.message || e).split("\n")[0]}`); process.exitCode = 1; }
    finally { if (srv) await srv.close(); }
  })();
}
