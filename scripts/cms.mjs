#!/usr/bin/env node
// claude-cms kit CLI — run from the kit repo.
//   node scripts/cms.mjs new <slug> <dir>       start a client IN THE EXISTING LANDING CLONE at
//                                               <dir>: pull, branch cms, kit + tools, one commit
//   node scripts/cms.mjs new <slug>              same, but clone Thrio/<slug> into ~/thrio/cms/<slug>
//                                               first — only when the repo is not on this machine yet
//   node scripts/cms.mjs install <client-repo>  install the kit into a client repo (once)
//   node scripts/cms.mjs sync <client-repo>     refresh kit files; local edits are kept
//   node scripts/cms.mjs check <client-repo>    version, local edits, missing files
//
// `new` is the whole per-client setup in one command; install/sync/check are its pieces.
// The documented path is `new <slug> <dir>` against the repo that already holds the live landing page:
// every client has one, and the CMS work belongs in it — never in a second repo.
// Nothing here ever pushes: a person decides what goes public.
//
// Managed files are owned by the kit and refreshed by sync.
// Seeded files are copied once and then belong to the project — sync never overwrites them.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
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
  // `npm --prefix studio exec sanity -- …` resolves the binary but runs it with the repo root as the
  // working directory, so the Sanity CLI cannot find studio/sanity.config.ts and fails with
  // ProjectRootNotFoundError. A script defined *inside* studio/package.json runs in studio/, which is
  // what the CLI needs — so the kit calls that instead.
  "studio:validate": "npm --prefix studio run validate",
  "studio:typegen": "npm --prefix studio run typegen",
  "cms:state": "node tools/state.mjs",
  // A fixed-port server for a PERSON to click through out/ in a browser. check-site and a11y use
  // their own throwaway port; this one is stable so a tab stays usable.
  "serve:out": "node tools/serve-out.mjs",
};

/**
 * Scripts the standalone Studio defines in `studio/package.json`.
 *
 * `typegen` must extract the schema first: `typegen generate` reads `schema.json`, so without a fresh
 * extract it types the previous schema (or fails on the first run). `--enforce-required-fields` makes a
 * required field non-optional in the generated types, and `--force` overwrites the existing extract.
 */
export const STUDIO_SCRIPTS = {
  "dev": "sanity dev",
  "build": "sanity build",
  "validate": "sanity schema validate",
  "typegen": "sanity schema extract --enforce-required-fields --force && sanity typegen generate",
  // Point the local Studio at the free TEST project. There was no legal way to do this before:
  // settings deny reading a .env file, and only a script may carry a VAR=value prefix. So the two
  // targets live in studio/sanity.config.ts as committed, NON-SECRET ids (the site already ships the
  // project id as NEXT_PUBLIC_SANITY_PROJECT_ID) and a script selects one. Every call stays plain.
  "preview": "SANITY_STUDIO_TARGET=test sanity dev --port 3333",
  "build:test": "SANITY_STUDIO_TARGET=test sanity build",
  // seed.ts takes --target=test, or --project=<id> for an id that is not in the config. Its write
  // token comes from the environment at run time: never a flag, never logged, never committed.
  "seed:test": "sanity exec scripts/seed.ts -- --target=test",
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

// ---------- new project: one command per client ----------

export const ORG = "Thrio";

/** Where a client project lands unless a second argument overrides it. */
export const projectDir = (slug, home = os.homedir()) => path.join(home, "thrio", "cms", slug);

/** A repo name, not an option or a path — the slug reaches `gh` and `git` as an argument. */
const SLUG = /^[a-z0-9][a-z0-9._-]*$/i;

/**
 * `owner/name` from a git remote URL — `git@github.com:Owner/Name.git`, `https://github.com/Owner/Name`
 * and `ssh://git@host/Owner/Name.git` all give `Owner/Name`. null when it is not that shape.
 * The slug and the GitHub repo name are allowed to differ: the slug names the project, the remote
 * names the repo, and in an existing clone the remote is the truth.
 */
export function remoteRepo(url) {
  const m = String(url || "").trim().split("\n")[0].match(/[:/]([^/:]+)\/([^/]+?)(?:\.git)?\/?$/);
  return m ? `${m[1]}/${m[2]}` : null;
}

/** One command, one call. Never through a shell; stderr is kept for the error message. */
function runCommand(file, args, cwd) {
  try {
    const out = execFileSync(file, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { ok: true, out: out || "" };
  } catch (e) {
    return { ok: false, out: `${e.stdout || ""}${e.stderr || ""}`.trim() || e.message, code: e.status ?? 1 };
  }
}

/**
 * Start a client in one command, **in the repo that already serves the landing page**: pull, switch to
 * `cms`, install (or sync) the kit through install(), install the tools, commit. It never pushes and
 * never touches `main`'s content — the live landing page keeps serving from `main` until /publish.
 *
 * Two modes, decided by what is on disk:
 *
 * - **adopt** (`new <slug> <dir>`, the documented path) — `<dir>` is already a git clone. GitHub is not
 *   consulted at all: the folder is here, the remote is whatever the clone says, and the slug is only
 *   the project's name. A `gh repo view Thrio/<slug>` precheck would fail a repo whose GitHub name is
 *   not the slug — and reach the network — for nothing.
 * - **clone** (`new <slug>`) — nothing on disk yet, so `Thrio/<slug>` is cloned first. Here the gh
 *   prechecks stay: without them the command fails halfway through.
 *
 * `run` is injectable so a test never reaches gh, git, npm or the network.
 */
export function newProject(slug, { dir, kit = KIT, run = runCommand, home = os.homedir() } = {}) {
  if (!slug) throw new Error("usage: node scripts/cms.mjs new <slug> <dir> — <dir> is the existing landing clone");
  if (!SLUG.test(slug)) throw new Error(`"${slug}" is not a repo name — letters, digits, ".", "_" and "-" only`);
  const target = path.resolve(dir || projectDir(slug, home));
  if (inside(kit, target)) throw new Error("a client project lives outside the kit, never inside it");

  const steps = [];
  const must = (label, file, args, cwd, hint) => {
    const r = run(file, args, cwd);
    steps.push({ label, ok: r.ok });
    if (!r.ok) throw new Error(`${label} failed — ${hint}\n  ${(r.out || "").split("\n").slice(0, 3).join("\n  ")}`);
    return r.out;
  };

  // 1 · the folder — adopt the clone that is here, or clone the repo when it is not
  const adopted = fs.existsSync(path.join(target, ".git"));
  let repo = `${ORG}/${slug}`, remote = null, slugMatchesRemote = true;
  let pull = null;

  if (adopted) {
    remote = (run("git", ["remote", "get-url", "origin"], target).out || "").trim().split("\n")[0] || null;
    const name = remoteRepo(remote);
    if (name) {
      repo = name;
      slugMatchesRemote = name.split("/").pop().toLowerCase() === slug.toLowerCase();
    }

    // A dirty tree stops the run before anything is touched. Step 5 is `git add -A` and one commit, so
    // whatever is sitting in the landing repo uncommitted — a half-finished edit, a local experiment —
    // would be swept into the kit's own commit on a branch the client's site is built from.
    const st = run("git", ["status", "--porcelain"], target);
    if (!st.ok) throw new Error(`git status failed in ${target} — look at the folder by hand\n  ${(st.out || "").split("\n")[0]}`);
    const dirty = (st.out || "").trim();
    if (dirty) {
      const shown = dirty.split("\n").slice(0, 3).map((l) => `  ${l}`).join("\n");
      throw new Error(`${target} has uncommitted changes — commit or stash them, then run this again:\n${shown}${dirty.split("\n").length > 3 ? "\n  …" : ""}\nthis command ends with "git add -A" and one commit, so anything left in the tree would go into it`);
    }

    // A pull that cannot fast-forward is not a reason to stop: the folder is here and the rest still
    // applies. It is reported so a person can look.
    const r = run("git", ["pull", "--ff-only"], target);
    pull = { ok: r.ok, note: r.ok ? "" : (r.out || "").split("\n")[0] };
    steps.push({ label: "git pull --ff-only", ok: r.ok });
  } else {
    // Fail here, not halfway through: no gh, no login, no repo.
    if (!run("gh", ["--version"]).ok) throw new Error("gh is not installed — install the GitHub CLI, then: gh auth login");
    if (!run("gh", ["auth", "status"]).ok) throw new Error("gh is not authenticated — run: gh auth login (you sign in yourself; never paste a token here)");
    if (!run("gh", ["repo", "view", repo, "--json", "name"]).ok) throw new Error(`${repo} does not exist, or your gh account cannot see it — point this at the existing landing clone instead: node scripts/cms.mjs new ${slug} <dir>`);

    const here = fs.existsSync(target) ? fs.readdirSync(target).filter((e) => e !== ".DS_Store") : [];
    if (here.length) throw new Error(`${target} is not empty and is not a git repo — move it aside, or name another folder: node scripts/cms.mjs new ${slug} <dir>`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    must("gh repo clone", "gh", ["repo", "clone", repo, target], undefined, "check the network and that you can read the repo");
  }

  // 2 · branch cms — `main` keeps serving the approved landing page
  const hasCms = run("git", ["rev-parse", "--verify", "--quiet", "refs/heads/cms"], target).ok;
  must(hasCms ? "git switch cms" : "git switch -c cms", "git",
    hasCms ? ["switch", "cms"] : ["switch", "-c", "cms"], target,
    "the working tree has changes — commit or stash them, then run this again");

  // 3 · the kit, through install() — sync() when the folder already has it
  const already = fs.existsSync(path.join(target, LOCK));
  const kitResult = already ? sync(target, { kit }) : install(target, { kit });
  steps.push({ label: already ? "cms sync" : "cms install", ok: true });

  // 4 · the tools, once per folder
  const tools = path.join(target, "tools");
  must("npm ci --ignore-scripts", "npm", ["ci", "--ignore-scripts"], tools, "Node 22 and tools/package-lock.json are needed");
  must("npx playwright install chromium", "npx", ["playwright", "install", "chromium"], tools, "run it by hand in tools/ — the browser download may be blocked here");

  // 5 · one commit, never a push
  const version = kitVersion(kit);
  const message = `New project from claude-cms ${version}`;
  must("git add -A", "git", ["add", "-A"], target, "check the folder by hand");
  const nothing = run("git", ["diff", "--cached", "--quiet"], target).ok;   // exits 1 when something is staged
  if (!nothing) must("git commit", "git", ["commit", "-m", message], target, "set user.name and user.email for git");

  return { slug, repo, remote, slugMatchesRemote, target, version, branch: "cms", adopted, cloned: !adopted, pull, kit: already ? "synced" : "installed", kitResult, committed: !nothing, message, steps };
}

// ---------- CLI ----------
const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const [cmd, ...rest] = process.argv.slice(2);
  const args = rest.filter((a) => !a.startsWith("--"));
  const flag = (n) => rest.includes(`--${n}`);
  try {
    if (cmd === "new") {
      const r = newProject(args[0] || "", { dir: args[1] });
      console.log(`${r.adopted ? "adopted" : "cloned"} ${r.repo} \u00b7 branch ${r.branch} \u00b7 kit ${r.kit} (claude-cms ${r.version}) \u00b7 tools installed`);
      if (!r.slugMatchesRemote) console.log(`  slug "${r.slug}" is not the repo name (${r.repo}) \u2014 that is fine: the slug names the project, the remote names the repo`);
      if (r.pull && !r.pull.ok) console.log(`  could not pull: ${r.pull.note} \u2014 look at the folder before you build`);
      if (r.kitResult?.seeded?.length) console.log(`  seeded: ${r.kitResult.seeded.join(", ")}`);
      if (r.kitResult?.conflicts?.length) console.log(`  kept local edit(s): ${r.kitResult.conflicts.join(", ")}`);
      if (r.kitResult?.scripts?.kept?.length) console.log(`  kept your own scripts: ${r.kitResult.scripts.kept.join(", ")} \u2014 check they do the same thing (.claude/rules/stack.md)`);
      if (r.kitResult?.scripts?.note) console.log(`  ${r.kitResult.scripts.note}`);
      console.log(r.committed ? `  committed "${r.message}" \u2014 nothing pushed` : "  nothing new to commit");
      console.log(`Folder: ${r.target}`);
      console.log(`Next: open that folder alone in Claude, start a new session, then: /start-implement ${r.slug}`);
    } else if (cmd === "install") {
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
      console.log("usage: cms new <slug> <dir> | install <dir> [--no-scripts] | sync <dir> [--force] | check <dir> [--strict]");
      process.exitCode = cmd ? 1 : 0;
    }
  } catch (e) { console.error(`cms: ${e.message}`); process.exitCode = 1; }
}
