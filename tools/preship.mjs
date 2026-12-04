#!/usr/bin/env node
// The gate before anything leaves the team.
//   node tools/preship.mjs                 quick scan
//   node tools/preship.mjs --audit         also runs npm audit (needs network)
//   node tools/preship.mjs --handoff <dir> checks an export folder before the client gets it
//
// BLOCKER -> exit 1. JSON: .cms/checks/preship.json
// It never prints a secret value — only the file and the variable name.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { writeJsonInside, codeRoots } from "./lib/paths.mjs";
import { checkFloor } from "./lib/versions.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(".cms", "checks");

const read = (root, rel) => { try { return fs.readFileSync(path.join(root, rel), "utf8"); } catch { return ""; } };
const exists = (root, rel) => fs.existsSync(path.join(root, rel));
const SKIPPED_DIR = /^(node_modules|\.git|\.next|out|\.open-next|\.cms|dist|build|\.vercel|\.wrangler|\.kit-updates)$/;
// tools/ is kit-managed: any change to it is caught by the lock-file check below, and scanning the
// kit's own example strings would report findings that are not in the client's code.
const SKIPPED_TOP = /^tools$/;

/** Relative paths of the project's own files, pruning build, dependency and kit folders. */
export function sourceFiles(root, rel = "", out = []) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) return out;
  for (const e of fs.readdirSync(full, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const next = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) { if (!SKIPPED_DIR.test(e.name) && !(rel === "" && SKIPPED_TOP.test(e.name))) sourceFiles(root, next, out); }
    else if (e.isFile()) out.push(next);
  }
  return out;
}

/** Looks like a real credential rather than a placeholder. */
export function looksSecret(value) {
  const v = String(value || "").trim().replace(/^["']|["']$/g, "");
  if (v.length < 20) return false;
  if (/^(your|example|changeme|xxx|placeholder|<|\$\{)/i.test(v)) return false;
  return /^(sk|pk_live|rk_live|ghp|gho|github_pat|sanity|skSanity|AIza|xox[baprs])[-_A-Za-z0-9]/.test(v)
    || /^eyJ[A-Za-z0-9_-]{10,}\./.test(v)                    // JWT
    || /^[A-Fa-f0-9]{40,}$/.test(v)                          // long hex
    || /^[A-Za-z0-9+/]{40,}={0,2}$/.test(v);                 // long base64
}

/** Files whose `integrity` hashes are base64 digests, never credentials. */
export const LOCKFILE = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml)$/;

/**
 * Sanity tokens (`sk` + 20 or more token characters) on one line.
 *
 * Two things stop a base64 digest reading as a token. A lockfile `integrity` line is skipped
 * outright, and anywhere else the match must not sit inside a base64 run — no `A-Za-z0-9 + / =`
 * immediately either side. Both are needed: a sha512 hash is `sha512-` followed by base64, so a
 * chance "sk" right after the dash has a word boundary in front of it and only the trailing `+` or
 * `/` gives it away. Without this the scan reported a BLOCKER for every few hundred lockfile lines,
 * so no run could ever be recorded clean and the gate became noise.
 */
export function sanityTokens(line, { lockfile = false } = {}) {
  if (lockfile && /"integrity"\s*:/.test(line)) return [];
  const out = [];
  const re = /\bsk[A-Za-z0-9]{20,}\b/g;
  for (let m; (m = re.exec(line));) {
    const before = line[m.index - 1] ?? "";
    const after = line[m.index + m[0].length] ?? "";
    if (/[A-Za-z0-9+/=]/.test(before) || /[A-Za-z0-9+/=]/.test(after)) continue;
    out.push(m[0]);
  }
  return out;
}

const PUBLIC_SECRET_NAME = /^NEXT_PUBLIC_.*(SECRET|TOKEN|KEY|PASSWORD|PRIVATE)/i;
const PUBLIC_SAFE = /^NEXT_PUBLIC_(TURNSTILE_SITE_KEY|SANITY_PROJECT_ID|SANITY_DATASET|SANITY_API_VERSION|SITE_URL|CF_BEACON_TOKEN)$/i;
const HEADERS_REQUIRED = ["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy"];

export function scan(root, { handoff = false } = {}) {
  const F = [];
  const add = (severity, check, detail) => F.push({ severity, check, detail });

  // ---- secrets ----
  for (const rel of sourceFiles(root)) {
    const base = path.basename(rel);
    if (/^\.env($|\.)/.test(base) && base !== ".env.example") {
      try {
        const tracked = execFileSync("git", ["ls-files", "--error-unmatch", rel], { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
        if (tracked) add("BLOCKER", "Secret file in git", `${rel} is tracked — remove it from git and rotate anything it held`);
      } catch { /* not tracked: good */ }
    }
    if (/\.(ts|tsx|js|jsx|mjs|json|jsonc|css|md|yml|yaml|toml)$/.test(base) || /^\.env\.example$/.test(base)) {
      const text = read(root, rel);
      if (!text) continue;
      const lockfile = LOCKFILE.test(rel);
      for (const line of text.split("\n")) {
        const m = line.match(/\b(NEXT_PUBLIC_[A-Z0-9_]+)\s*[:=]\s*(.+)$/);
        if (m) {
          if (PUBLIC_SECRET_NAME.test(m[1]) && !PUBLIC_SAFE.test(m[1])) add("BLOCKER", "Secret-looking public variable", `${rel}: ${m[1]} — a NEXT_PUBLIC_ value ships to every visitor`);
          else if (looksSecret(m[2]) && base === ".env.example") add("BLOCKER", "Value in .env.example", `${rel}: ${m[1]} — this file holds names only`);
        }
        if (/deploy_hooks\/[A-Za-z0-9-]{8,}/.test(line)) add("BLOCKER", "Deploy hook URL in the repo", `${rel} — the hook URL is a secret and lives only in the Sanity webhook settings`);
        if (sanityTokens(line, { lockfile }).length) add("BLOCKER", "Sanity token in the repo", `${rel} — rotate it and read it from the environment instead`);
      }
      if (/dangerouslyAllowSVG\s*:\s*true/.test(text)) add("BLOCKER", "dangerouslyAllowSVG", `${rel} — never process an uploaded SVG`);
    }
  }

  // ---- stand-ins and unfinished content ----
  if (exists(root, "public/_peer")) add("BLOCKER", "Reference stand-ins", "public/_peer/ exists — stand-ins must never reach a client or production");
  // Both layouts: src/… or app/, components/, lib/ in the repo root.
  const pending = codeRoots(root).flatMap((d) => sourceFiles(root, d)).filter((r) => /\.(tsx?|jsx?|mdx?|json)$/.test(r) && read(root, r).includes("[[PENDING"));
  if (pending.length) add(handoff ? "BLOCKER" : "HIGH", "Pending content", `${pending.length} file(s) contain [[PENDING]] — the client must supply these or accept them in writing`);

  // ---- headers ----
  const headers = read(root, "public/_headers");
  if (!headers) add("BLOCKER", "No public/_headers", "a static export ignores next.config headers — _headers is the only place they come from");
  else for (const h of HEADERS_REQUIRED) if (!headers.includes(h)) add("BLOCKER", "Missing security header", `public/_headers has no ${h}`);

  // ---- versions ----
  if (exists(root, "package.json")) {
    const floorFile = exists(root, "tools/security-floor.json") ? path.join(root, "tools/security-floor.json") : path.join(HERE, "security-floor.json");
    try {
      const { findings } = checkFloor(root, floorFile);
      for (const f of findings) add(f.severity === "blocker" ? "BLOCKER" : "HIGH", "Version floor", `${f.package}: ${f.detail}`);
    } catch (e) { add("HIGH", "Version floor", `could not check: ${String(e.message || e).split("\n")[0]}`); }
    if (!exists(root, "package-lock.json")) add("BLOCKER", "No lockfile", "package-lock.json must be committed — npm ci needs it");
    try {
      const pkg = JSON.parse(read(root, "package.json"));
      const odd = Object.entries(pkg.scripts || {}).filter(([, v]) => /wrangler deploy|vercel |git push|curl |rm -rf/.test(v)).map(([k]) => k);
      if (odd.length) add("HIGH", "Dangerous package script", `${odd.join(", ")} — publishing is /publish with the go-ahead`);
    } catch { /* unreadable */ }
  }

  // ---- kit integrity ----
  try {
    const lock = JSON.parse(read(root, "claude-cms.lock"));
    const edited = Object.entries(lock.files || {})
      .filter(([rel, hash]) => exists(root, rel) && crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex") !== hash)
      .map(([rel]) => rel);
    if (edited.length) add("HIGH", "Kit file edited here", `${edited.slice(0, 3).join(", ")}${edited.length > 3 ? " …" : ""} — kit changes belong in claude-cms`);
  } catch { /* no lock */ }

  // ---- handoff export ----
  if (handoff) {
    const forbidden = [".claude", "tools", "PLAN.md", "STATE.md", "claude-cms.lock", ".cms", "research", "brief", ".mcp.json"];
    for (const f of forbidden) if (exists(root, f)) add("BLOCKER", "Internal file in the export", `${f} must not reach the client`);
    if (!exists(root, "docs/editor-guide.md")) add("BLOCKER", "No editor guide", "docs/editor-guide.md is the deliverable the client actually uses");
  }

  return F;
}

export const ADVISORY_FILE = "security-advisories.json";

/**
 * Advisories a person has accepted in writing, from `security-advisories.json` in the repo root.
 *
 * Some highs cannot be fixed from the client's repo at all — 11 of them arrive as a peer dependency of
 * `sanity`, with no version of the site's own tree that moves them. Without a way to record that, every
 * audit stayed HIGH for ever, and a standing HIGH nobody can act on teaches people to ignore the list.
 *
 * An acceptance has to say what it covers, why, who accepted it and when it is looked at again. An
 * entry with no `review_by`, or one past it, does **not** count: the point is a decision that expires,
 * not a permanent exemption. The same entry also belongs in `PLAN.md` → Decisions.
 */
export function acceptedAdvisories(root, now = new Date()) {
  let parsed;
  try { parsed = JSON.parse(read(root, ADVISORY_FILE)); } catch { return { entries: [], problems: [] }; }
  const list = Array.isArray(parsed) ? parsed : (parsed.accepted || []);
  const entries = [], problems = [];
  for (const e of list) {
    const what = e && (e.advisory || e.package);
    if (!what) { problems.push(`${ADVISORY_FILE}: an entry names neither a package nor an advisory`); continue; }
    if (!e.why || !e.accepted_by) { problems.push(`${ADVISORY_FILE}: "${what}" needs "why" and "accepted_by"`); continue; }
    const until = Date.parse(e.review_by);
    if (!Number.isFinite(until)) { problems.push(`${ADVISORY_FILE}: "${what}" needs a "review_by" date — an acceptance expires`); continue; }
    if (until < now.getTime()) { problems.push(`${ADVISORY_FILE}: "${what}" was accepted until ${e.review_by} — review it or raise the date`); continue; }
    entries.push(e);
  }
  return { entries, problems };
}

/** Package name + advisory ids per high/critical vulnerability in `npm audit --json`. */
export function auditFindings(json) {
  const out = [];
  for (const [name, v] of Object.entries(json?.vulnerabilities || {})) {
    if (!/^(high|critical)$/.test(v?.severity || "")) continue;
    const ids = new Set();
    for (const via of v.via || []) {
      const url = typeof via === "object" ? String(via.url || "") : "";
      const m = url.match(/(GHSA-[0-9a-z-]+)/i);
      if (m) ids.add(m[1].toUpperCase());
    }
    // `fixAvailable` is false, true, or the version npm would move to. Only a named version is a
    // patch we can take with an exact-version override; `true` can mean a major bump, which is a
    // person's decision (stack.md).
    const fa = v.fixAvailable;
    const fix = fa && typeof fa === "object" && fa.version ? String(fa.version) : null;
    out.push({ package: name, severity: v.severity, ids: [...ids], fix });
  }
  return out;
}

/** Does an acceptance cover this finding? */
const covers = (entry, f) =>
  (entry.advisory && f.ids.some((id) => id.toUpperCase() === String(entry.advisory).toUpperCase()))
  || (entry.package && entry.package === f.package);

export function judgeAudit(json, root, now = new Date()) {
  const { entries, problems } = acceptedAdvisories(root, now);
  const F = problems.map((detail) => ({ severity: "HIGH", check: "Accepted advisory", detail }));

  const findings = auditFindings(json);
  const counts = json?.metadata?.vulnerabilities || {};
  // Older npm output has only the counts; fall back to them so nothing is silently dropped.
  if (!findings.length) {
    const bad = (counts.high || 0) + (counts.critical || 0);
    if (bad) F.push({ severity: "HIGH", check: "npm audit", detail: `${counts.critical || 0} critical, ${counts.high || 0} high in runtime dependencies — update within the same major, or accept each in ${ADVISORY_FILE} with a reason and a review date` });
    return F;
  }

  const open = findings.filter((f) => !entries.some((e) => covers(e, f)));
  const accepted = findings.length - open.length;
  if (open.length) {
    // Patch first, accept only what has no patch: name the version so the fix is one override away.
    const patchable = open.filter((f) => f.fix);
    const names = open.slice(0, 4).map((f) => `${f.package} (${f.severity}${f.fix ? ` → ${f.fix}`  : ", no patch"})`).join(", ");
    const how = patchable.length
      ? `patch ${patchable.length} with an exact-version overrides entry, then accept what is left in ${ADVISORY_FILE} with a reason and a review date`
      : `no patch inside the major — accept each in ${ADVISORY_FILE} with a reason and a review date`;
    F.push({ severity: "HIGH", check: "npm audit", detail: `${open.length} high/critical in runtime dependencies: ${names}${open.length > 4 ? " …" : ""} — ${how}` });
  }
  if (accepted) {
    const next = entries.map((e) => e.review_by).sort()[0];
    F.push({ severity: "WARN", check: "Accepted advisory", detail: `${accepted} high/critical accepted in ${ADVISORY_FILE} (next review ${next}) — recorded in PLAN.md → Decisions, not fixed` });
  }
  return F;
}

export function runAudit(root) {
  const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };
  let json = null;
  try {
    json = parse(execFileSync("npm", ["audit", "--omit=dev", "--audit-level=high", "--json"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 120000 }));
  } catch (e) {
    // npm audit exits non-zero when it finds something; the JSON is still on stdout.
    json = parse(String(e.stdout || ""));
  }
  if (!json) return [{ severity: "WARN", check: "npm audit", detail: "could not run (offline?) — run it before publishing" }];
  return judgeAudit(json, root);
}

export function render(findings, { handoff = false } = {}) {
  const n = { BLOCKER: 0, HIGH: 0, WARN: 0 };
  for (const f of findings) n[f.severity] = (n[f.severity] || 0) + 1;
  const order = { BLOCKER: 0, HIGH: 1, WARN: 2 };
  const L = [`preship${handoff ? " --handoff" : ""} · BLOCKER ${n.BLOCKER} · HIGH ${n.HIGH} · WARN ${n.WARN}`];
  for (const f of [...findings].sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 12)) L.push(`  ${f.severity.padEnd(7)} ${f.check}: ${f.detail}`.slice(0, 200));
  if (findings.length > 12) L.push(`  … ${findings.length - 12} more in ${OUT}/preship.json`);
  L.push(n.BLOCKER ? "Next: /fix every BLOCKER — nothing publishes until this is clean."
    : n.HIGH ? "Next: fix each HIGH, or write it down in PLAN.md Decisions with why it is safe."
      : handoff ? "Next: the export is clean — the client can get this repo." : "Next: clean — continue /test.");
  return { text: L.join("\n"), counts: n };
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const argv = process.argv.slice(2);
  const hi = argv.indexOf("--handoff");
  const handoff = hi >= 0;
  const target = handoff && argv[hi + 1] && !argv[hi + 1].startsWith("--") ? path.resolve(argv[hi + 1]) : process.cwd();
  try {
    const findings = scan(target, { handoff });
    if (argv.includes("--audit")) findings.push(...runAudit(target));
    const r = render(findings, { handoff });
    writeJsonInside(process.cwd(), path.join(OUT, "preship.json"), { time: new Date().toISOString(), target, handoff, findings, counts: r.counts });
    console.log(r.text);
    process.exitCode = r.counts.BLOCKER ? 1 : 0;
  } catch (e) { console.error(`preship: ${String(e.message || e).split("\n")[0]}`); process.exitCode = 1; }
}
