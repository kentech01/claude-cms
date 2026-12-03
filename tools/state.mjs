#!/usr/bin/env node
// Where is this CMS project, and what is next?
//   node tools/state.mjs                      summary (<= 12 lines) ending with "Next:"
//   node tools/state.mjs --json               machine output
//   node tools/state.mjs --stage publish      gate: exit 1 when an earlier stage is not done
//   node tools/state.mjs --no-probe           skip the slow tooling probes
//
// Reads PLAN.md and STATE.md. It never writes anything.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { layout, hasCode, codeRoots } from "./lib/paths.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const STAGES = ["intake", "model", "studio", "wire", "pages", "test", "publish"];

const read = (root, rel) => { try { return fs.readFileSync(path.join(root, rel), "utf8"); } catch { return ""; } };
const exists = (root, rel) => fs.existsSync(path.join(root, rel));

// ---------- markdown ----------

/** The lines under a `## Title` heading, up to the next heading of any level. */
export function section(md, title) {
  const lines = md.split("\n");
  const i = lines.findIndex((l) => /^#{2,4} /.test(l) && l.replace(/^#+\s*/, "").toLowerCase().startsWith(title.toLowerCase()));
  if (i < 0) return "";
  const out = [];
  for (let j = i + 1; j < lines.length; j++) { if (/^#{1,6} /.test(lines[j])) break; out.push(lines[j]); }
  return out.join("\n");
}

/** Table rows as arrays of trimmed cells, without the header row and the separator. */
export function tableRows(md) {
  const rows = md.split("\n").filter((l) => /^\s*\|.*\|\s*$/.test(l)).map((l) => l.trim().slice(1, -1).split("|").map((c) => c.trim()));
  return rows.filter((r, i) => i > 0 && !r.every((c) => /^:?-{3,}:?$/.test(c)));
}

/** A template placeholder that is still unfilled. Text inside backticks is documentation, not a slot. */
const unfilled = (line) => /\[REQUIRED/.test(line.replace(/`[^`]*`/g, ""));

/** Placeholders a later stage fills — not a reason to block the current one. */
const LATER = /(at|after) \/publish|after \/test|when created|after phase|exact records|date\]/i;

const approved = (state, what) => tableRows(section(state, "Approvals")).some((r) => r[0] && r[0].toLowerCase().includes(what) && r[1]);

/**
 * A /test Result cell that says the run was clean.
 * The cell must *be* "clean" — markdown emphasis and surrounding whitespace are stripped first, so
 * `clean`, ` Clean ` and `**clean**` all pass. A substring test used to let "not clean" through the
 * publish gate, which made the gate noise.
 */
export const isClean = (cell) => String(cell ?? "").replace(/[*_`~]/g, "").trim().toLowerCase() === "clean";

function headSha(root) {
  try { return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { return null; }
}

/** Routes the plan says are live, from the Sitemap table. */
export function liveRoutes(plan) {
  return tableRows(section(plan, "Sitemap"))
    .filter((r) => (r[2] || "").toLowerCase() === "live" && /^`?\//.test(r[1] || ""))
    .map((r) => r[1].replace(/`/g, ""));
}

function grepPending(root, dirs = codeRoots(root)) {
  const hits = [];
  const walk = (rel) => {
    const full = path.join(root, rel);
    if (!fs.existsSync(full)) return;
    for (const e of fs.readdirSync(full, { withFileTypes: true })) {
      const next = path.join(rel, e.name);
      if (e.isDirectory()) { if (!/node_modules|\.next|\.git/.test(e.name)) walk(next); }
      else if (/\.(tsx?|jsx?|mdx?|json|css)$/.test(e.name)) {
        const text = read(root, next);
        if (text.includes("[[PENDING")) hits.push(next);
      }
    }
  };
  for (const dir of [].concat(dirs)) walk(dir);
  return hits;
}

// ---------- tooling ----------

export function tooling(root, { probe = true } = {}) {
  const T = [];
  const add = (level, msg, fix = "") => T.push({ level, msg, fix });
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 22) add("BLOCKER", `Node ${process.versions.node} (need 22)`, "nvm install 22 && nvm alias default 22");
  if (!exists(root, ".git")) add("HIGH", "not a git repo", "git init");
  if (!exists(root, "tools/node_modules/playwright")) add("BLOCKER", "check tools not installed", "cd tools, then: npm ci --ignore-scripts");
  else if (probe) {
    const browsers = [path.join(process.env.HOME || "", "Library/Caches/ms-playwright"), path.join(process.env.HOME || "", ".cache/ms-playwright")];
    if (!browsers.some((d) => fs.existsSync(d))) add("BLOCKER", "Playwright Chromium missing", "cd tools, then: npx playwright install chromium");
  }

  const floorFile = exists(root, "tools/security-floor.json") ? path.join(root, "tools/security-floor.json") : path.join(HERE, "security-floor.json");
  try {
    const age = Math.floor((Date.now() - Date.parse(JSON.parse(fs.readFileSync(floorFile, "utf8")).updated)) / 86400000);
    const left = 30 - age;
    if (left < 0) add("HIGH", `security floor ${age} days old`, "coordinator: read the Next.js and React advisories, update tools/security-floor.json, then cms sync");
    else if (left <= 7) add("WARN", `security floor expires in ${left} days`, "coordinator: refresh tools/security-floor.json");
  } catch { /* no floor file */ }

  // Kit files must not be edited inside a client repo.
  try {
    const lock = JSON.parse(read(root, "claude-cms.lock"));
    const edited = Object.entries(lock.files || {})
      .filter(([rel, hash]) => exists(root, rel) && crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex") !== hash)
      .map(([rel]) => rel);
    if (edited.length) add("HIGH", `${edited.length} kit file(s) edited here: ${edited.slice(0, 3).join(", ")}${edited.length > 3 ? " …" : ""}`, "undo them; kit changes belong in claude-cms");
  } catch { /* no lock yet */ }

  try {
    const pkg = JSON.parse(read(root, "package.json"));
    const odd = Object.entries(pkg.scripts || {}).filter(([, v]) => /wrangler deploy|vercel |git push|curl |rm -rf/.test(v)).map(([k]) => k);
    if (odd.length) add("HIGH", `package scripts that deploy or delete: ${odd.join(", ")}`, "remove them; publishing is /publish with the go-ahead");
    const want = ["dev", "build", "lint", "typecheck", "verify", "build:mock"];
    const missing = want.filter((s) => !(pkg.scripts || {})[s]);
    if (missing.length) add("HIGH", `package.json lacks script(s): ${missing.join(", ")}`, "add them (see .claude/rules/stack.md)");
  } catch { /* no package.json yet — phase A */ }

  return T;
}

// ---------- stages ----------

export function stageStatus(root) {
  const plan = read(root, "PLAN.md");
  const state = read(root, "STATE.md");
  const sha = headSha(root);
  const S = {};

  { // intake
    const m = [];
    if (!plan) m.push("PLAN.md missing — run /start-implement");
    const left = plan.split("\n").filter((l) => unfilled(l) && !LATER.test(l));
    if (left.length) m.push(`${left.length} [REQUIRED] line(s) in PLAN.md`);
    if (!/✅\s*(Confirmed|In build|Tested|Launched)/.test(plan) && !/Status \|.*✅/.test(plan)) {
      if (!/⬜ Draft → ✅/.test(plan) && !plan.includes("✅ Confirmed")) m.push("PLAN.md status is not Confirmed");
    }
    if (!approved(state, "intake")) m.push("no intake approval in STATE.md");
    S.intake = m;
  }

  { // model
    const m = [];
    const model = section(plan, "Content model");
    if (!model) m.push("PLAN.md has no Content model section");
    if (tableRows(model).some((r) => r.some(unfilled))) m.push("Content model rows not filled");
    if (!/Confirmed:\s*✅/.test(model)) m.push("Content model not marked Confirmed in PLAN.md");
    if (tableRows(section(plan, "Band inventory")).some((r) => r.some(unfilled))) m.push("Band inventory not filled (phase B)");
    S.model = m;
  }

  // Both layouts are accepted: `src/app/…` and `app/…` in the repo root (see lib/paths.mjs).
  const L = layout(root);
  const mockDir = L.under("sanity/mock");

  { // studio
    const m = [];
    if (!exists(root, "studio")) m.push("studio/ missing");
    else if (!exists(root, "studio/schemaTypes") || !fs.readdirSync(path.join(root, "studio/schemaTypes")).length) m.push("studio/schemaTypes is empty");
    if (exists(root, "studio/package.json")) {
      // The Studio defines its own scripts: run from the repo root the Sanity CLI cannot find
      // studio/sanity.config.ts and stops with ProjectRootNotFoundError (.claude/rules/stack.md).
      try {
        const s = JSON.parse(read(root, "studio/package.json")).scripts || {};
        const missing = ["validate", "typegen"].filter((k) => !s[k]);
        if (missing.length) m.push(`studio/package.json lacks script(s): ${missing.join(", ")} — npm run studio:* calls them`);
        else if (!/schema extract/.test(s.typegen)) m.push("studio/package.json typegen must run `sanity schema extract --enforce-required-fields --force` before `typegen generate`");
      } catch { m.push("studio/package.json is not readable JSON"); }
    }
    const mock = exists(root, mockDir) ? fs.readdirSync(path.join(root, mockDir)).filter((f) => f.endsWith(".json")) : [];
    if (!mock.length) m.push(`no mock fixtures in ${mockDir} (the site must build with CONTENT_SOURCE=mock)`);
    S.studio = m;
  }

  { // wire
    const m = [];
    for (const rel of ["sanity/queries.ts", "sanity/client.ts", "app/sitemap.ts", "app/robots.ts"]) {
      if (!hasCode(root, rel)) m.push(`${L.under(rel)} missing${rel.endsWith("queries.ts") ? " (one GROQ module)" : ""}`);
    }
    if (!exists(root, "public/_headers")) m.push("public/_headers missing (a static export ignores next.config headers)");
    S.wire = m;
  }

  { // pages
    const m = [];
    const want = liveRoutes(plan);
    if (!want.length) m.push("PLAN.md Sitemap has no live routes");
    const done = new Map(tableRows(section(state, "Pages")).filter((r) => r[0]).map((r) => [r[0].replace(/`/g, ""), (r[2] || "").toLowerCase()]));
    for (const route of want) {
      const status = done.get(route);
      if (!status) m.push(`${route}: no row in STATE.md Pages`);
      else if (!/^(ok|needs review|deferred)$/.test(status)) m.push(`${route}: status "${status || "empty"}"`);
    }
    S.pages = m;
  }

  { // test
    const m = [];
    const runs = tableRows(section(state, "Test runs")).filter((r) => r[0]);
    const clean = runs.filter((r) => isClean(r[2]));
    if (!runs.length) m.push("no /test run recorded in STATE.md");
    else if (!clean.length) m.push("no clean /test run recorded");
    else if (sha && !clean.some((r) => (r[1] || "").includes(sha))) m.push(`the clean /test run is not for the current commit (${sha}) — re-run /test`);
    S.test = m;
  }

  { // publish
    const m = [];
    if (!approved(state, "publish")) m.push("no publish go-ahead in STATE.md Approvals");
    const pending = grepPending(root);
    if (pending.length) m.push(`${pending.length} file(s) still contain [[PENDING]]: ${pending.slice(0, 2).join(", ")}${pending.length > 2 ? " …" : ""}`);
    if (exists(root, "public/_peer")) m.push("public/_peer/ still exists — stand-ins must never reach production");
    const ops = tableRows(section(plan, "Ops"));
    for (const key of ["Sanity project", "GitHub repo"]) {
      const row = ops.find((r) => (r[0] || "").toLowerCase().includes(key.toLowerCase()));
      if (row && row.slice(1).some(unfilled)) m.push(`PLAN.md Ops: "${row[0]}" not filled`);
    }
    const domain = tableRows(section(plan, "Overview")).find((r) => /live domain/i.test(r[0] || ""));
    if (domain && unfilled(domain[1] || "")) m.push("PLAN.md Overview: live domain not filled");
    S.publish = m;
  }

  return S;
}

export function currentStage(status) {
  for (const s of STAGES) if ((status[s] || []).length) return s;
  return "done";
}

const NEXT = {
  intake: "/start-implement — read the landing repo, fill PLAN.md, confirm the content model",
  model: "/start-implement phase D — confirm the content model before any schema code",
  studio: "/start-implement phase E — build the Studio, schema and mock fixtures",
  wire: "/start-implement phase F — wire the existing bands to Sanity",
  pages: "/start-implement phase G — build the remaining pages",
  test: "/test — the full proof gate",
  publish: "/publish — Cloudflare preview, then the domain records for Ken",
  done: "nothing — this project is launched. Keep the cms branch until the client signs off",
};

export function report(root, { probe = true } = {}) {
  const T = tooling(root, { probe });
  const status = stageStatus(root);
  const stage = currentStage(status);
  return { stage, status, tooling: T, next: NEXT[stage], blockers: T.filter((t) => t.level === "BLOCKER").length };
}

export function render(r) {
  const L = [];
  const stageIdx = STAGES.indexOf(r.stage);
  L.push(`claude-cms · stage: ${r.stage}${stageIdx >= 0 ? ` (${stageIdx + 1}/${STAGES.length})` : ""}`);
  for (const t of r.tooling.filter((x) => x.level !== "WARN").slice(0, 4)) L.push(`  ${t.level.padEnd(7)} ${t.msg}${t.fix ? ` → ${t.fix}` : ""}`.slice(0, 180));
  for (const s of STAGES) {
    const miss = r.status[s] || [];
    if (!miss.length) continue;
    L.push(`  ${s}: ${miss.length} open`);
    for (const m of miss.slice(0, 3)) L.push(`    - ${m}`.slice(0, 180));
    if (miss.length > 3) L.push(`    - … ${miss.length - 3} more`);
    break; // only the stage that is actually next
  }
  for (const t of r.tooling.filter((x) => x.level === "WARN").slice(0, 2)) L.push(`  WARN    ${t.msg}`);
  if (r.blockers) L.push(`Fix the BLOCKER above first — nothing else will work.`);
  L.push(`Next: ${r.next}`);
  return L.join("\n");
}

// ---------- CLI ----------

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const argv = process.argv.slice(2);
  const flag = (name) => argv.includes(`--${name}`);
  const value = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : null; };
  const root = process.cwd();
  try {
    const r = report(root, { probe: !flag("no-probe") });
    const want = value("stage");
    if (flag("json")) { console.log(JSON.stringify(r, null, 2)); }
    else { console.log(render(r)); }
    if (want) {
      if (!STAGES.includes(want) && want !== "implement") { console.error(`state: --stage must be one of ${STAGES.join(", ")} (or "implement")`); process.exitCode = 1; }
      else {
        // "implement" means any stage up to and including pages.
        const target = want === "implement" ? "pages" : want;
        const earlier = STAGES.slice(0, STAGES.indexOf(target));
        const blocked = earlier.filter((s) => (r.status[s] || []).length);
        if (r.blockers) { console.error(`state: tooling BLOCKER — fix it before ${want}`); process.exitCode = 1; }
        else if (blocked.length) { console.error(`state: cannot run ${want} — ${blocked.join(", ")} not done`); process.exitCode = 1; }
      }
    }
  } catch (e) { console.error(`state: ${String(e.message || e).split("\n")[0]}`); process.exitCode = 1; }
}
