#!/usr/bin/env node
// claude-cms kit CLI — run from the kit repo.
//   node scripts/cms.mjs install <client-repo>  install the kit into a client repo (once)
//   node scripts/cms.mjs sync <client-repo>     refresh kit files; local edits are kept
//   node scripts/cms.mjs check <client-repo>    version, local edits, missing files
//
// Managed files are owned by the kit and refreshed by sync.
// Seeded files are copied once and then belong to the project — sync never overwrites them.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

export const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const LOCK = "claude-cms.lock";

const MANAGED_DIRS = [".claude/commands", ".claude/skills", ".claude/rules", "tools"];
const MANAGED_FILES = ["CLAUDE.md", ".claude/settings.json", ".mcp.json", ".claudeignore"];

/** Lines a client repo needs in .gitignore so kit working files never get committed. */
export const GITIGNORE_LINES = [".cms/", ".kit-updates/"];

/** template in the kit -> where it lands in the client repo (copied once, then theirs) */
const SEEDED = {
  "templates/PLAN.md": "PLAN.md",
  "templates/STATE.md": "STATE.md",
  "templates/env.example": ".env.example",
  "templates/editor-guide.md": "docs/editor-guide.md",
};

/** Kit scripts a client repo needs so every agent call stays one plain command. */
export const KIT_SCRIPTS = {
  "typecheck": "tsc --noEmit",
  "verify": "npm run lint && npm run typecheck && npm run build",
  "build:mock": "CONTENT_SOURCE=mock next build",
  "studio:validate": "npm --prefix studio exec sanity -- schema validate",
  "studio:typegen": "npm --prefix studio exec sanity -- typegen generate",
  "cms:state": "node tools/state.mjs",
};

// The kit's own tests and working files stay in the kit: a client repo gets only what a run needs.
const SKIP = (rel) => /(^|\/)(node_modules|\.git)(\/|$)|\.DS_Store$|^tools\/(test|\.cms)(\/|$)/.test(rel);
const posix = (p) => p.split(path.sep).join("/");
const sha = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const inside = (base, target) => { const r = path.relative(base, target); return r === "" || (!r.startsWith("..") && !path.isAbsolute(r)); };

function walk(root, rel, out) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) return out;
  const st = fs.lstatSync(full);
  if (st.isSymbolicLink() || SKIP(rel)) return out;
  if (st.isDirectory()) for (const e of fs.readdirSync(full)) walk(root, posix(path.join(rel, e)), out);
  else if (st.isFile()) out.push(posix(rel));
  return out;
}

export function managedFiles(root = KIT) {
  const out = [];
  for (const d of MANAGED_DIRS) walk(root, d, out);
  for (const f of MANAGED_FILES) if (fs.existsSync(path.join(root, f))) out.push(f);
  return out.sort();
}

export function kitVersion(root = KIT) {
  const f = path.join(root, "VERSION");
  return fs.existsSync(f) ? fs.readFileSync(f, "utf8").trim() : "unknown";
}

function copy(rel, from, to, dest = rel) {
  const dst = path.join(to, dest);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(path.join(from, rel), dst);
  return dst;
}

function readLock(dir) {
  const f = path.join(dir, LOCK);
  if (!fs.existsSync(f)) throw new Error(`${dir} has no ${LOCK} — run: node scripts/cms.mjs install ${dir}`);
  return JSON.parse(fs.readFileSync(f, "utf8"));
}

const writeLock = (dir, lock) => fs.writeFileSync(path.join(dir, LOCK), JSON.stringify(lock, null, 2) + "\n");

/** Add the kit's scripts to a client package.json without touching the ones already there. */
export function mergeScripts(dir, scripts = KIT_SCRIPTS) {
  const file = path.join(dir, "package.json");
  if (!fs.existsSync(file)) return { added: [], kept: [], note: "no package.json yet — add the scripts after the app exists" };
  const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
  pkg.scripts = pkg.scripts || {};
  const added = [], kept = [];
  for (const [k, v] of Object.entries(scripts)) {
    if (pkg.scripts[k]) { if (pkg.scripts[k] !== v) kept.push(k); }
    else { pkg.scripts[k] = v; added.push(k); }
  }
  if (added.length) fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + "\n");
  return { added, kept };
}

/** Add the kit's working folders to the client's .gitignore, keeping everything already there. */
export function mergeGitignore(dir, lines = GITIGNORE_LINES) {
  const file = path.join(dir, ".gitignore");
  const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const have = new Set(current.split("\n").map((l) => l.trim()));
  const missing = lines.filter((l) => !have.has(l));
  if (!missing.length) return { added: [] };
  const body = current && !current.endsWith("\n") ? `${current}\n` : current;
  fs.writeFileSync(file, `${body}${current ? "\n" : ""}# claude-cms working files\n${missing.join("\n")}\n`);
  return { added: missing };
}

export function install(dir, { kit = KIT, scripts = true } = {}) {
  const target = path.resolve(dir);
  if (inside(kit, target)) throw new Error("install into a client repo outside the kit, never into the kit itself");
  if (!fs.existsSync(target)) throw new Error(`${target} does not exist — clone the client repo first`);
  if (fs.existsSync(path.join(target, LOCK))) throw new Error(`${target} already has ${LOCK} — use: node scripts/cms.mjs sync ${dir}`);

  const managed = managedFiles(kit);
  for (const rel of managed) copy(rel, kit, target);

  const seeded = {};
  const seededNew = [];
  for (const [from, to] of Object.entries(SEEDED)) {
    if (!fs.existsSync(path.join(kit, from))) continue;
    seeded[from] = sha(path.join(kit, from));
    if (fs.existsSync(path.join(target, to))) continue;      // never overwrite the project's own file
    const dst = copy(from, kit, target, to);
    if (/\.md$/.test(to)) {
      const text = fs.readFileSync(dst, "utf8")
        .replaceAll("[VERSION]", kitVersion(kit))
        .replaceAll("[date]", new Date().toISOString().slice(0, 10));
      fs.writeFileSync(dst, text);
    }
    seededNew.push(to);
  }

  const now = new Date().toISOString();
  writeLock(target, {
    kit: "claude-cms",
    version: kitVersion(kit),
    installed: now,
    synced: now,
    files: Object.fromEntries(managed.map((rel) => [rel, sha(path.join(target, rel))])),
    seeded,
  });

  const s = scripts ? mergeScripts(target) : { added: [], kept: [] };
  const g = mergeGitignore(target);
  return { target, managed: managed.length, seeded: seededNew, scripts: s, gitignore: g, version: kitVersion(kit) };
}

export function sync(dir, { kit = KIT, force = false } = {}) {
  const target = path.resolve(dir);
  const lock = readLock(target);
  const kitFiles = managedFiles(kit);
  const report = { from: lock.version, to: kitVersion(kit), updated: [], added: [], conflicts: [], removedInKit: [], templates: [] };
  const files = {};

  for (const rel of kitFiles) {
    const dst = path.join(target, rel);
    const kitHash = sha(path.join(kit, rel));
    if (!fs.existsSync(dst)) { copy(rel, kit, target); report.added.push(rel); files[rel] = kitHash; continue; }
    const local = sha(dst);
    if (local === kitHash) { files[rel] = kitHash; continue; }
    const untouched = lock.files[rel] && local === lock.files[rel];
    if (!untouched && !force) { report.conflicts.push(rel); files[rel] = lock.files[rel] || local; continue; }
    copy(rel, kit, target); report.updated.push(rel); files[rel] = kitHash;
  }
  for (const rel of Object.keys(lock.files || {})) if (!kitFiles.includes(rel)) report.removedInKit.push(rel);

  // Seeded files belong to the project. A changed template lands in .kit-updates/ for a person to merge.
  const seeded = { ...(lock.seeded || {}) };
  for (const [from, to] of Object.entries(SEEDED)) {
    const src = path.join(kit, from);
    if (!fs.existsSync(src)) continue;
    const kitHash = sha(src);
    const dst = path.join(target, to);
    if (!fs.existsSync(dst)) { copy(from, kit, target, to); report.added.push(to); seeded[from] = kitHash; continue; }
    if (seeded[from] === kitHash) { continue; }
    const upd = path.join(".kit-updates", `${to}.${report.to}.md`);
    fs.mkdirSync(path.dirname(path.join(target, upd)), { recursive: true });
    fs.copyFileSync(src, path.join(target, upd));
    const mine = new Set(fs.readFileSync(dst, "utf8").split("\n"));
    const theirs = fs.readFileSync(src, "utf8").split("\n");
    report.templates.push({ file: to, update: posix(upd), change: `${theirs.filter((l) => l.trim() && !mine.has(l)).length} new or changed line(s)` });
    seeded[from] = kitHash;
  }
  if (report.templates.length) {
    const readme = path.join(target, ".kit-updates", "README.md");
    const head = fs.existsSync(readme) ? fs.readFileSync(readme, "utf8")
      : "# Kit template updates\n\nYour own files were not touched. Merge what applies by hand, commit, then delete the merged file (and this folder when it is empty).\n\n| Your file | New template | Change |\n|---|---|---|\n";
    fs.writeFileSync(readme, head + report.templates.map((t) => `| \`${t.file}\` | \`${t.update}\` | ${t.change} (kit ${report.to}) |`).join("\n") + "\n");
  }

  writeLock(target, { ...lock, version: kitVersion(kit), synced: new Date().toISOString(), files, seeded });
  report.scripts = mergeScripts(target);
  return report;
}

export function check(dir, { kit = KIT } = {}) {
  const target = path.resolve(dir);
  const lock = readLock(target);
  const out = { projectVersion: lock.version, kitVersion: kitVersion(kit), outdated: [], localEdits: [], missing: [] };
  for (const rel of managedFiles(kit)) {
    const dst = path.join(target, rel);
    if (!fs.existsSync(dst)) { out.missing.push(rel); continue; }
    const local = sha(dst);
    if (lock.files[rel] && local !== lock.files[rel]) out.localEdits.push(rel);
    else if (local !== sha(path.join(kit, rel))) out.outdated.push(rel);
  }
  return out;
}

// ---------- CLI ----------
const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const [cmd, ...rest] = process.argv.slice(2);
  const args = rest.filter((a) => !a.startsWith("--"));
  const flag = (n) => rest.includes(`--${n}`);
  try {
    if (cmd === "install") {
      const r = install(args[0] || "", { scripts: !flag("no-scripts") });
      console.log(`installed claude-cms ${r.version} into ${r.target} — ${r.managed} kit files, ${r.seeded.length} seeded (${r.seeded.join(", ") || "none"})`);
      if (r.scripts.added?.length) console.log(`  package.json scripts added: ${r.scripts.added.join(", ")}`);
      if (r.scripts.kept?.length) console.log(`  kept your own scripts: ${r.scripts.kept.join(", ")} — check they do the same thing (.claude/rules/stack.md)`);
      if (r.scripts.note) console.log(`  ${r.scripts.note}`);
      console.log("Next: cd tools, then: npm ci --ignore-scripts");
    } else if (cmd === "sync") {
      const r = sync(args[0] || ".", { force: flag("force") });
      console.log(`sync ${r.from} → ${r.to}: ${r.updated.length} updated, ${r.added.length} added, ${r.conflicts.length} local edit(s) kept`);
      for (const f of r.conflicts) console.log(`  kept local edit: ${f} (re-run with --force to replace, or move the change into the kit)`);
      for (const f of r.removedInKit) console.log(`  no longer in the kit: ${f} (delete it by hand if unused)`);
      for (const t of r.templates) console.log(`  template changed: ${t.file} → review ${t.update} (${t.change})`);
      if (r.scripts?.added?.length) console.log(`  package.json scripts added: ${r.scripts.added.join(", ")}`);
      console.log("Next: open a new session so the updated kit is loaded.");
    } else if (cmd === "check") {
      const r = check(args[0] || ".");
      console.log(`project ${r.projectVersion} · kit ${r.kitVersion} · ${r.outdated.length} outdated · ${r.localEdits.length} local edit(s) · ${r.missing.length} missing`);
      for (const f of r.localEdits) console.log(`  local edit: ${f}`);
      for (const f of r.missing) console.log(`  missing: ${f}`);
      process.exitCode = flag("strict") && (r.localEdits.length || r.missing.length || r.outdated.length) ? 1 : 0;
    } else {
      console.log("usage: cms install <dir> [--no-scripts] | sync <dir> [--force] | check <dir> [--strict]");
      process.exitCode = cmd ? 1 : 0;
    }
  } catch (e) { console.error(`cms: ${e.message}`); process.exitCode = 1; }
}
