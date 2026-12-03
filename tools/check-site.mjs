#!/usr/bin/env node
// Visual and runtime QA of OUR build (loopback only) — screenshots at each width, plus the checks that
// catch what "looks done" hides: overflow, console/CSP errors, loops, off-centre blocks, uneven gaps,
// overlapping text, small tap targets, leftover PENDING and stand-ins.
//
//   node tools/check-site.mjs --serve out --pages /,/about
//   node tools/check-site.mjs --base http://localhost:3000 --pages / --qa
//   node tools/check-site.mjs --serve out --pages / --launch       (publish-time severity)
//   node tools/check-site.mjs --serve out --pages / --hide-fixed   (sticky header out of the capture)
//
// BLOCKER -> exit 1. JSON: .cms/checks/site-check.json. Screenshots: .cms/checks/site/.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { checkUrl, isLoopbackHost } from "./lib/guard.mjs";
import { launchBrowser, hardenedContext } from "./lib/browser.mjs";
import { writeInside, writeJsonInside, pageSlug } from "./lib/paths.mjs";
import { pageQaFacts, overlaps, asymmetric, offScale, siblingGaps, loopSuspect, verdict, DEV_NOISE } from "./lib/sitecheck.mjs";

const OUT = path.join(".cms", "checks");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) continue;
    const k = argv[i].slice(2), n = argv[i + 1];
    if (n === undefined || n.startsWith("--")) a[k] = true; else { a[k] = n; i++; }
  }
  return a;
}

/** One page at one width, judged from the collected facts and the runtime events. */
export function judge(facts, rt, { launch = false } = {}) {
  const F = [];
  const add = (severity, check, detail) => F.push({ severity, check, detail });

  if (facts.overflow.scrollWidth > facts.overflow.clientWidth + 1) add("BLOCKER", "Horizontal overflow", `page is ${facts.overflow.scrollWidth}px wide in a ${facts.overflow.clientWidth}px viewport`);
  for (const e of rt.errors.slice(0, 4)) add("BLOCKER", "Console error", e);
  for (const r of rt.failed.slice(0, 4)) add(/favicon/.test(r) ? "WARN" : "BLOCKER", "Failed request", r);
  for (const c of rt.csp.slice(0, 4)) add("BLOCKER", "CSP violation", c);
  for (const s of facts.brokenImages) add("BLOCKER", "Broken image", s);
  const loop = loopSuspect(rt.loop);
  if (loop.length) add("BLOCKER", "Possible infinite loop", loop.join("; "));
  if (facts.viewportMeta === false) add("BLOCKER", "No viewport meta", "phones would render this 980px wide — check the root layout");
  if (facts.h1 !== 1) add("BLOCKER", "Headings", `${facts.h1} h1 elements (need exactly 1)`);

  if (facts.pending.length) add(launch ? "BLOCKER" : "WARN", "Pending content", facts.pending.join(" · "));
  if (facts.peerRefs) add("BLOCKER", "Reference stand-ins", `${facts.peerRefs} element(s) load /_peer/ files — these must never reach a client`);

  for (const o of facts.outside.slice(0, 4)) add("HIGH", "Outside the viewport", o);
  for (const o of overlaps(facts.texts).slice(0, 4)) add("HIGH", "Overlapping text", `${o.a} × ${o.b} (${o.pct}%)`);
  for (const c of facts.centred.filter((x) => asymmetric(x))) add("HIGH", "Off-centre", `${c.sel}: left ${c.leftGap}px vs right ${c.rightGap}px`);
  for (const s of facts.spacing) {
    // Spacing declared through a token — `var(--gutter)`, a `clamp()` gutter — is on the scale by
    // definition, whatever px it resolves to at this width. Flagging it was most of the HIGH noise.
    // `tokenKeys` is per property, so a hand-written value on an element whose gutter is a token is
    // still reported.
    const token = new Set(s.tokenKeys || []);
    const own = (s.vals || []).filter(([k]) => !token.has(k));
    const bad = offScale(own.map(([, v]) => v), facts.base, facts.named);
    if (bad.length) add("HIGH", "Off-scale spacing", `${s.sel}: ${own.filter(([, v]) => bad.includes(v)).map(([k, v]) => `${k} ${v}px`).join(", ")} (scale ${facts.base}px)`);
  }
  for (const g of facts.groups) { const r = siblingGaps(g.rects); if (r && r.spread > 2) add("HIGH", "Uneven gaps", `${g.sel}: ${r.axis} gaps ${r.gaps.join("/")}px`); }
  for (const t of facts.taps) add("HIGH", "Tap target < 44px", t);

  for (const h of facts.heavyImages) add("WARN", "Oversized image", h);
  for (const n of facts.noAlt) add("WARN", "Image without alt", n);
  if (facts.imageSlots.length) add(launch ? "HIGH" : "WARN", "Empty image slots", facts.imageSlots.join(", "));
  return F;
}

// A fixed or sticky header repeats down a full-page screenshot, which hides the page being reviewed.
// Geometry checks already leave pinned elements out; --hide-fixed also takes them out of the capture.
const HIDE_FIXED_CSS = "[data-qa-pinned]{visibility:hidden!important}";

async function checkPage(context, url, width, height, { hideFixed = false } = {}) {
  const page = await context.newPage();
  const rt = { errors: [], failed: [], csp: [], loop: { mutations: 0, requests: 0, longTaskMs: 0 } };
  const origin = new URL(url).origin;
  page.on("console", (m) => {
    const t = m.text();
    if (DEV_NOISE.test(t)) return;
    if (/Content Security Policy|Refused to (load|execute|apply|connect|frame)/i.test(t)) rt.csp.push(t.slice(0, 200));
    else if (m.type() === "error") rt.errors.push(t.slice(0, 200));
  });
  page.on("pageerror", (e) => rt.errors.push(`uncaught: ${String(e.message || e).slice(0, 180)}`));
  page.on("response", (r) => { const u = r.url(); if (r.status() >= 400 && u.startsWith(origin) && !DEV_NOISE.test(u)) rt.failed.push(`${r.status()} ${u.slice(origin.length) || "/"}`); });
  let counting = false;
  page.on("request", (r) => { if (counting && !DEV_NOISE.test(r.url())) rt.loop.requests++; });
  try {
    await page.goto(url, { waitUntil: "load", timeout: 45000 });
    await sleep(2000);
    await page.evaluate(() => {
      window.__qa = { m: 0, lt: 0 };
      new MutationObserver((list) => { for (const x of list) window.__qa.m += x.type === "childList" ? x.addedNodes.length + x.removedNodes.length : 1; }).observe(document, { childList: true, characterData: true, subtree: true });
      try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__qa.lt += e.duration; }).observe({ type: "longtask" }); } catch { /* unsupported */ }
    });
    counting = true; await sleep(3000); counting = false;
    const q = await page.evaluate(() => window.__qa).catch(() => ({ m: 0, lt: 0 }));
    rt.loop.mutations = q.m; rt.loop.longTaskMs = q.lt;
    // Scroll once so reveals and lazy images settle, then back to the top for the shot.
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < Math.min(h, 30000); y += Math.round(height * 0.8)) { await page.evaluate((t) => window.scrollTo(0, t), y); await sleep(120); }
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(1200);
    rt.csp.push(...(await page.evaluate(() => window.__csp || []).catch(() => [])));
    // Collect the facts from the page as it really is, before anything is hidden for the capture.
    const facts = await page.evaluate(pageQaFacts, { band: null });
    if (hideFixed) {
      await page.evaluate(() => {
        for (const e of document.querySelectorAll("*")) if (/fixed|sticky/.test(getComputedStyle(e).position)) e.setAttribute("data-qa-pinned", "");
      }).catch(() => {});
      await page.addStyleTag({ content: HIDE_FIXED_CSS }).catch(() => {});
    }
    const shot = await page.screenshot({ fullPage: true, animations: "disabled", caret: "hide", timeout: 30000 }).catch(() => null);
    return { facts, rt, shot };
  } finally { await page.close().catch(() => {}); }
}

export async function runCheckSite(opts) {
  const root = process.cwd();
  const start = new URL(opts.base);
  if (!checkUrl(opts.base, { allowLoopback: true }).ok || !isLoopbackHost(start.hostname)) {
    throw new Error("check-site only checks our own build on localhost / 127.0.0.1 — production is checked by hand in /publish");
  }
  const { browser } = await launchBrowser({ channel: process.env.CAPTURE_CHANNEL || "chromium", headless: true });
  const results = [];
  try {
    for (const width of opts.widths) {
      const height = width < 768 ? 844 : width < 1200 ? 1024 : 900;
      const { context } = await hardenedContext(browser, { width, height, allowLoopback: true, origin: start.origin });
      await context.addInitScript(() => {
        document.addEventListener("securitypolicyviolation", (e) => { (window.__csp = window.__csp || []).push(`${e.violatedDirective} blocked ${e.blockedURI || "inline"}`); });
      });
      try {
        for (const route of opts.pages) {
          const url = new URL(route, start).toString();
          const { facts, rt, shot } = await checkPage(context, url, width, height, { hideFixed: opts.hideFixed });
          if (shot) writeInside(root, path.join(OUT, "site", `${pageSlug(route)}-${width}.png`), shot);
          results.push({ route, width, findings: judge(facts, rt, { launch: opts.launch }) });
        }
      } finally { await context.close().catch(() => {}); }
    }
  } finally { await browser.close().catch(() => {}); }
  const summary = verdict(results.flatMap((r) => r.findings));
  writeJsonInside(root, path.join(OUT, "site-check.json"), { time: new Date().toISOString(), base: opts.base, launch: opts.launch, pages: results, summary });
  return { results, summary };
}

export function render({ results, summary }, opts) {
  const L = [`check-site · ${opts.pages.length} route(s) × ${opts.widths.join("/")} · BLOCKER ${summary.BLOCKER} · HIGH ${summary.HIGH} · WARN ${summary.WARN}`];
  const order = { BLOCKER: 0, HIGH: 1, WARN: 2 };
  const flat = results.flatMap((r) => r.findings.map((f) => ({ ...f, at: `${r.route}@${r.width}` }))).sort((a, b) => order[a.severity] - order[b.severity]);
  for (const f of flat.slice(0, 11)) L.push(`  ${f.severity.padEnd(7)} ${f.at} ${f.check}: ${f.detail}`.slice(0, 200));
  if (flat.length > 11) L.push(`  … ${flat.length - 11} more in ${OUT}/site-check.json`);
  L.push(`Screenshots: ${OUT}/site/ — open them and write one verdict line per route and width.`);
  L.push(summary.BLOCKER ? "Next: /fix every BLOCKER, then re-run." : summary.HIGH ? "Next: fix the HIGH items (or explain each), then re-run." : "Next: clean — continue.");
  return L.join("\n");
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const a = parseArgs(process.argv.slice(2));
  const widths = String(a.widths || "390,1440").split(",").map(Number).filter((n) => n >= 320 && n <= 2560);
  if (a.qa && !widths.includes(768)) widths.push(768);
  const opts = {
    base: typeof a.base === "string" ? a.base : "http://localhost:3000/",
    pages: String(a.pages || "/").split(",").map((p) => p.trim()).filter(Boolean),
    widths: widths.sort((x, y) => y - x),
    launch: Boolean(a.launch),
    hideFixed: Boolean(a["hide-fixed"]),
  };
  (async () => {
    let srv = null;
    try {
      if (typeof a.serve === "string") { const { serveStatic } = await import("./lib/serve.mjs"); srv = await serveStatic(a.serve); opts.base = srv.url; }
      const r = await runCheckSite(opts);
      console.log(render(r, opts));
      process.exitCode = r.summary.BLOCKER ? 1 : 0;
    } catch (e) { console.error(`check-site: ${String(e.message || e).split("\n")[0]}`); process.exitCode = 1; }
    finally { if (srv) await srv.close(); }
  })();
}
