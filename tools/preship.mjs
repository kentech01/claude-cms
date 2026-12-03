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
import { writeJsonInside } from "./lib/paths.mjs";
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
      for (const line of text.split("\n")) {
        const m = line.match(/\b(NEXT_PUBLIC_[A-Z0-9_]+)\s*[:=]\s*(.+)$/);
        if (m) {
          if (PUBLIC_SECRET_NAME.test(m[1]) && !PUBLIC_SAFE.test(m[1])) add("BLOCKER", "Secret-looking public variable", `${rel}: ${m[1]} — a NEXT_PUBLIC_ value ships to every visitor`);
          else if (looksSecret(m[2]) && base === ".env.example") add("BLOCKER", "Value in .env.example", `${rel}: ${m[1]} — this file holds names only`);
        }
        if (/deploy_hooks\/[A-Za-z0-9-]{8,}/.test(line)) add("BLOCKER", "Deploy hook URL in the repo", `${rel} — the hook URL is a secret and lives only in the Sanity webhook settings`);
        if (/\bsk[A-Za-z0-9]{20,}\b/.test(line)) add("BLOCKER", "Sanity token in the repo", `${rel} — rotate it and read it from the environment instead`);
      }
      if (/dangerouslyAllowSVG\s*:\s*true/.test(text)) add("BLOCKER", "dangerouslyAllowSVG", `${rel} — never process an uploaded SVG`);
    }
  }

  // ---- stand-ins and unfinished content ----
  if (exists(root, "public/_peer")) add("BLOCKER", "Reference stand-ins", "public/_peer/ exists — stand-ins must never reach a client or production");
  const pending = sourceFiles(root, "src").filter((r) => /\.(tsx?|jsx?|mdx?|json)$/.test(r) && read(root, r).includes("[[PENDING"));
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

export function runAudit(root) {
  try {
    const raw = execFileSync("npm", ["audit", "--omit=dev", "--audit-level=high", "--json"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 120000 });
    const j = JSON.parse(raw);
    const v = j.metadata?.vulnerabilities || {};
    const bad = (v.high || 0) + (v.critical || 0);
    return bad ? [{ severity: "HIGH", check: "npm audit", detail: `${v.critical || 0} critical, ${v.high || 0} high in runtime dependencies — update within the same major, or write down why no visitor can reach them` }] : [];
  } catch (e) {
    // npm audit exits non-zero when it finds something; the JSON is still on stdout.
    const out = String(e.stdout || "");
    try {
      const v = JSON.parse(out).metadata?.vulnerabilities || {};
      const bad = (v.high || 0) + (v.critical || 0);
      return bad ? [{ severity: "HIGH", check: "npm audit", detail: `${v.critical || 0} critical, ${v.high || 0} high in runtime dependencies` }] : [];
    } catch { return [{ severity: "WARN", check: "npm audit", detail: "could not run (offline?) — run it before publishing" }]; }
  }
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
