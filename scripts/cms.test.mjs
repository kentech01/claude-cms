import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { install, sync, check, newProject, newSiteProject, projectDir, remoteRepo, mergeScripts, managedFiles, flowFiles, flowSeeded, kitVersion, KIT, LOCK, KIT_SCRIPTS, STUDIO_SCRIPTS, ORG, FLOWS, DEFAULT_FLOW } from "./cms.mjs";

const tmp = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `cms-${name}-`));

/** A throwaway copy of the kit, so a test can change a "kit" file without touching the real one. */
function fakeKit() {
  const dir = tmp("kit");
  fs.writeFileSync(path.join(dir, "VERSION"), "1.0.0\n");
  fs.writeFileSync(path.join(dir, "CLAUDE.md"), "# entrypoint\n");
  fs.mkdirSync(path.join(dir, ".claude/commands"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".claude/commands/test.md"), "# /test\n");
  fs.mkdirSync(path.join(dir, ".claude/rules"), { recursive: true });
  fs.writeFileSync(path.join(dir, ".claude/rules/security.md"), "# security\n");
  fs.mkdirSync(path.join(dir, "tools"), { recursive: true });
  fs.writeFileSync(path.join(dir, "tools/state.mjs"), "// state\n");
  fs.mkdirSync(path.join(dir, "templates"), { recursive: true });
  fs.writeFileSync(path.join(dir, "templates/PLAN.md"), "# PLAN — kit [VERSION] on [date]\n");
  fs.writeFileSync(path.join(dir, "templates/STATE.md"), "# STATE\n");
  fs.writeFileSync(path.join(dir, "templates/env.example"), "NEXT_PUBLIC_SITE_URL=\n");
  fs.writeFileSync(path.join(dir, "templates/editor-guide.md"), "# guide\n");
  return dir;
}

test("the real kit lists its managed files and a version", () => {
  const files = managedFiles(KIT);
  assert.ok(files.includes("CLAUDE.md"), "CLAUDE.md is managed");
  assert.ok(files.some((f) => f.startsWith(".claude/commands/")), "commands are managed");
  assert.ok(files.some((f) => f.startsWith("tools/")), "tools are managed");
  assert.ok(!files.some((f) => f.includes("node_modules")), "node_modules is never managed");
  assert.match(kitVersion(KIT), /^\d+\.\d+\.\d+$/);
});

test("install copies kit files, seeds templates and writes a lock", () => {
  const kit = fakeKit(), repo = tmp("repo");
  const r = install(repo, { kit, scripts: false });
  assert.equal(r.version, "1.0.0");
  assert.ok(fs.existsSync(path.join(repo, "CLAUDE.md")));
  assert.ok(fs.existsSync(path.join(repo, ".claude/commands/test.md")));
  assert.ok(fs.existsSync(path.join(repo, "docs/editor-guide.md")), "the guide lands under docs/");
  assert.ok(fs.existsSync(path.join(repo, ".env.example")));
  const plan = fs.readFileSync(path.join(repo, "PLAN.md"), "utf8");
  assert.match(plan, /kit 1\.0\.0/, "[VERSION] is substituted");
  assert.ok(!plan.includes("[date]"), "[date] is substituted");
  const lock = JSON.parse(fs.readFileSync(path.join(repo, LOCK), "utf8"));
  assert.equal(lock.kit, "claude-cms");
  assert.ok(Object.keys(lock.files).length >= 4);
});

test("install refuses twice, refuses a missing folder, and refuses the kit itself", () => {
  const kit = fakeKit(), repo = tmp("repo");
  install(repo, { kit, scripts: false });
  assert.throws(() => install(repo, { kit }), /already has/);
  assert.throws(() => install(path.join(repo, "nope"), { kit }), /does not exist/);
  assert.throws(() => install(path.join(kit, "inner"), { kit }), /outside the kit/);
});

test("install never overwrites a PLAN.md the project already has", () => {
  const kit = fakeKit(), repo = tmp("repo");
  fs.writeFileSync(path.join(repo, "PLAN.md"), "# mine\n");
  install(repo, { kit, scripts: false });
  assert.equal(fs.readFileSync(path.join(repo, "PLAN.md"), "utf8"), "# mine\n");
});

test("sync updates untouched kit files and keeps local edits", () => {
  const kit = fakeKit(), repo = tmp("repo");
  install(repo, { kit, scripts: false });
  fs.writeFileSync(path.join(kit, ".claude/commands/test.md"), "# /test v2\n");
  fs.writeFileSync(path.join(kit, ".claude/rules/security.md"), "# security v2\n");
  fs.writeFileSync(path.join(repo, ".claude/rules/security.md"), "# edited by hand\n");
  fs.writeFileSync(path.join(kit, "VERSION"), "1.1.0\n");

  const r = sync(repo, { kit });
  assert.deepEqual(r.updated, [".claude/commands/test.md"]);
  assert.deepEqual(r.conflicts, [".claude/rules/security.md"]);
  assert.equal(fs.readFileSync(path.join(repo, ".claude/rules/security.md"), "utf8"), "# edited by hand\n");
  assert.equal(JSON.parse(fs.readFileSync(path.join(repo, LOCK), "utf8")).version, "1.1.0");

  const forced = sync(repo, { kit, force: true });
  assert.deepEqual(forced.updated, [".claude/rules/security.md"]);
});

test("sync delivers a changed template to .kit-updates instead of overwriting", () => {
  const kit = fakeKit(), repo = tmp("repo");
  install(repo, { kit, scripts: false });
  fs.writeFileSync(path.join(repo, "STATE.md"), "# STATE — with our run log\n");
  fs.writeFileSync(path.join(kit, "templates/STATE.md"), "# STATE\n\n## New section\n");
  fs.writeFileSync(path.join(kit, "VERSION"), "1.2.0\n");

  const r = sync(repo, { kit });
  assert.equal(r.templates.length, 1);
  assert.equal(r.templates[0].file, "STATE.md");
  assert.equal(fs.readFileSync(path.join(repo, "STATE.md"), "utf8"), "# STATE — with our run log\n", "our file is untouched");
  assert.ok(fs.existsSync(path.join(repo, r.templates[0].update)));
  assert.ok(fs.readFileSync(path.join(repo, ".kit-updates/README.md"), "utf8").includes("STATE.md"));

  const again = sync(repo, { kit });
  assert.equal(again.templates.length, 0, "the same template change is not delivered twice");
});

test("check reports version, local edits and missing files", () => {
  const kit = fakeKit(), repo = tmp("repo");
  install(repo, { kit, scripts: false });
  fs.writeFileSync(path.join(repo, "CLAUDE.md"), "# tampered\n");
  fs.rmSync(path.join(repo, "tools/state.mjs"));
  const r = check(repo, { kit });
  assert.equal(r.projectVersion, "1.0.0");
  assert.deepEqual(r.localEdits, ["CLAUDE.md"]);
  assert.deepEqual(r.missing, ["tools/state.mjs"]);
  assert.throws(() => check(tmp("bare"), { kit }), /has no claude-cms\.lock/);
});

test("mergeScripts adds the kit scripts and never replaces the project's own", () => {
  const repo = tmp("repo");
  assert.ok(mergeScripts(repo).note, "no package.json is reported, not an error");

  fs.writeFileSync(path.join(repo, "package.json"), JSON.stringify({ name: "x", scripts: { build: "next build", verify: "echo mine" } }, null, 2));
  const r = mergeScripts(repo);
  assert.ok(r.added.includes("build:mock"));
  assert.ok(r.added.includes("cms:state"));
  assert.deepEqual(r.kept, ["verify"], "a different verify is kept and reported");

  const pkg = JSON.parse(fs.readFileSync(path.join(repo, "package.json"), "utf8"));
  assert.equal(pkg.scripts.verify, "echo mine");
  assert.equal(pkg.scripts.build, "next build");
  assert.equal(pkg.scripts["build:mock"], KIT_SCRIPTS["build:mock"]);
});

test("every kit script is a single plain command or chains only inside npm", () => {
  // The Studio's own scripts run in studio/; --prefix ... exec would run in the repo root and fail
  // with ProjectRootNotFoundError.
  assert.match(KIT_SCRIPTS["studio:validate"], /^npm --prefix studio run /);
  assert.match(KIT_SCRIPTS["studio:typegen"], /^npm --prefix studio run /);
  assert.match(STUDIO_SCRIPTS.typegen, /schema extract .*--enforce-required-fields.*--force.*typegen generate/);
  for (const [name, cmd] of Object.entries(KIT_SCRIPTS)) {
    if (/&&/.test(cmd)) assert.ok(/^npm run/.test(cmd), `${name} may only chain npm run calls`);
    assert.ok(!/[|;`]|\$\(/.test(cmd), `${name} must not use pipes, semicolons or substitution`);
  }
});

test("mergeGitignore adds only the missing kit lines and keeps the rest", async () => {
  const { mergeGitignore, GITIGNORE_LINES } = await import("./cms.mjs");
  const repo = tmp("repo");
  assert.deepEqual(mergeGitignore(repo).added, GITIGNORE_LINES, "a repo with no .gitignore gets both lines");

  const second = tmp("repo");
  fs.writeFileSync(path.join(second, ".gitignore"), "node_modules/\n.cms/\n");
  const r = mergeGitignore(second);
  assert.deepEqual(r.added, [".kit-updates/"]);
  const text = fs.readFileSync(path.join(second, ".gitignore"), "utf8");
  assert.ok(text.startsWith("node_modules/\n.cms/\n"), "what was there is untouched");
  assert.equal(text.match(/\.cms\//g).length, 1, "no duplicate line");
  assert.deepEqual(mergeGitignore(second).added, [], "running it twice changes nothing");
});

// ---------- new ----------

/**
 * A fake command runner: every call is recorded and nothing reaches gh, git, npm or the network.
 * `fail` lists command prefixes that exit non-zero — which for `git diff --cached --quiet` is how
 * "there is something to commit" is spelled. `out` maps a command prefix to its stdout, which is how
 * `git remote get-url origin` and a dirty `git status --porcelain` are spelled.
 */
function fakeRun({ fail = [], out = {}, onClone } = {}) {
  const calls = [];
  const run = (file, args, cwd) => {
    const line = [file, ...args].join(" ");
    calls.push({ line, cwd });
    if (file === "gh" && args[0] === "repo" && args[1] === "clone" && onClone) onClone(args[3]);
    const ok = !fail.some((f) => line.startsWith(f));
    const hit = Object.keys(out).find((k) => line.startsWith(k));
    return { ok, out: ok ? (hit ? out[hit] : "") : `${line}: refused` };
  };
  run.calls = calls;
  run.lines = () => calls.map((c) => c.line);
  return run;
}

/** A folder that looks like an existing landing clone: a git repo with app/, components/ and lib/. */
function landingClone(name = "landing") {
  const dir = tmp(name);
  fs.mkdirSync(path.join(dir, ".git"), { recursive: true });
  for (const rel of ["app/page.tsx", "components/blocks/hero.tsx", "lib/copy.ts"]) {
    fs.mkdirSync(path.join(dir, path.dirname(rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), "// landing\n");
  }
  return dir;
}

test("new clones the repo, branches cms, installs the kit and tools, then commits once", () => {
  const kit = fakeKit(), home = tmp("home");
  const run = fakeRun({
    fail: ["git rev-parse", "git diff --cached"],   // no cms branch yet; something staged to commit
    onClone: (dir) => fs.mkdirSync(path.join(dir, ".git"), { recursive: true }),
  });
  const r = newProject("acme", { kit, home, run });

  assert.equal(r.target, path.join(home, "thrio", "cms", "acme"), "the default folder is ~/thrio/cms/<slug>");
  assert.equal(r.repo, "Thrio/acme");
  assert.equal(r.branch, "cms");
  assert.equal(r.cloned, true);
  assert.equal(r.kit, "installed");

  assert.deepEqual(run.lines(), [
    "gh --version",
    "gh auth status",
    "gh repo view Thrio/acme --json name",
    `gh repo clone Thrio/acme ${r.target}`,
    "git rev-parse --verify --quiet refs/heads/cms",
    "git switch -c cms",
    "npm ci --ignore-scripts",
    "npx playwright install chromium",
    "git add -A",
    "git diff --cached --quiet",
    `git commit -m New project from claude-cms ${kitVersion(kit)}`,
  ], "checks first, then clone → branch → kit → tools → commit");

  assert.ok(fs.existsSync(path.join(r.target, LOCK)), "install() ran: the lock is there");
  assert.ok(fs.existsSync(path.join(r.target, "CLAUDE.md")));
  assert.ok(fs.existsSync(path.join(r.target, "PLAN.md")), "and the templates are seeded");
  assert.equal(r.committed, true);
  assert.equal(r.message, `New project from claude-cms ${kitVersion(kit)}`);
  assert.ok(!run.lines().some((l) => /\bpush\b/.test(l)), "new never pushes");
  const inTools = run.calls.filter((c) => /^(npm ci|npx playwright)/.test(c.line));
  assert.equal(inTools.length, 2);
  assert.ok(inTools.every((c) => c.cwd === path.join(r.target, "tools")), "the tools install runs in tools/");
});

test("new fails clearly on gh, on a missing repo, on a bad slug and on a non-empty folder", () => {
  const kit = fakeKit(), home = tmp("home");
  assert.throws(() => newProject("acme", { kit, home, run: fakeRun({ fail: ["gh --version"] }) }), /gh is not installed/);
  assert.throws(() => newProject("acme", { kit, home, run: fakeRun({ fail: ["gh auth"] }) }), /not authenticated/);
  assert.throws(() => newProject("acme", { kit, home, run: fakeRun({ fail: ["gh repo view"] }) }), /does not exist/);
  assert.throws(() => newProject("", { kit, home, run: fakeRun() }), /usage/);
  assert.throws(() => newProject("--force", { kit, home, run: fakeRun() }), /not a repo name/);
  assert.throws(() => newProject("acme", { kit, home, dir: path.join(kit, "inner"), run: fakeRun() }), /outside the kit/);

  const busy = tmp("busy");
  fs.writeFileSync(path.join(busy, "notes.txt"), "mine\n");
  assert.throws(() => newProject("acme", { kit, home, dir: busy, run: fakeRun() }), /not empty and is not a git repo/);

  const stopped = fakeRun({ fail: ["gh auth"] });
  assert.throws(() => newProject("acme", { kit, home, run: stopped }));
  assert.ok(!stopped.lines().some((l) => l.includes("clone")), "it stops before touching the disk");
});

test("new pulls and syncs a folder that is already a project, and takes a target folder", () => {
  const kit = fakeKit(), home = tmp("home"), dir = tmp("acme");
  fs.mkdirSync(path.join(dir, ".git"), { recursive: true });
  install(dir, { kit, scripts: false });
  fs.writeFileSync(path.join(kit, ".claude/commands/test.md"), "# /test v2\n");
  fs.writeFileSync(path.join(kit, "VERSION"), "1.1.0\n");

  const run = fakeRun({ fail: ["git diff --cached"] });   // the cms branch is already there
  const r = newProject("acme", { kit, home, dir, run });

  assert.equal(r.target, path.resolve(dir), "the second argument overrides ~/thrio/cms/<slug>");
  assert.equal(r.cloned, false);
  assert.equal(r.kit, "synced");
  assert.deepEqual(r.kitResult.updated, [".claude/commands/test.md"], "sync refreshed the kit instead of failing");
  assert.ok(run.lines().includes("git pull --ff-only"));
  assert.ok(run.lines().includes("git switch cms"), "an existing cms branch is switched to, not created");
  assert.ok(!run.lines().some((l) => l.includes("switch -c")));
  assert.ok(!run.lines().some((l) => l.includes("clone")));
  assert.ok(!run.lines().some((l) => l.startsWith("gh ")), "an existing clone needs no GitHub call at all");
  assert.equal(r.message, "New project from claude-cms 1.1.0");
});

test("new reports a pull that could not fast-forward and carries on", () => {
  const kit = fakeKit(), home = tmp("home"), dir = tmp("acme");
  fs.mkdirSync(path.join(dir, ".git"), { recursive: true });
  install(dir, { kit, scripts: false });

  const run = fakeRun({ fail: ["git pull", "git diff --cached"] });
  const r = newProject("acme", { kit, home, dir, run });
  assert.equal(r.pull.ok, false);
  assert.match(r.pull.note, /refused/, "the first line of the failure is kept for the operator");
  assert.equal(r.kit, "synced", "a pull that did not run is not a reason to stop");
  assert.equal(r.committed, true);
});

test("projectDir keeps every client under ~/thrio/cms and ORG is the shared account", () => {
  assert.equal(projectDir("acme", "/h"), path.join("/h", "thrio", "cms", "acme"));
  assert.equal(ORG, "Thrio");
});

// ---------- new, against the existing landing repo (the documented path) ----------

test("new adopts the existing landing clone: no GitHub call, pull, branch cms, kit, one commit", () => {
  const kit = fakeKit(), home = tmp("home"), dir = landingClone();
  const run = fakeRun({
    fail: ["git rev-parse", "git diff --cached"],          // no cms branch yet; something to commit
    out: { "git remote get-url origin": "git@github.com:Thrio/villa-bora.git\n" },
  });
  const r = newProject("villa-bora", { kit, home, dir, run });

  assert.equal(r.adopted, true, "the folder was adopted, not cloned");
  assert.equal(r.cloned, false);
  assert.equal(r.target, path.resolve(dir));
  assert.equal(r.remote, "git@github.com:Thrio/villa-bora.git");
  assert.equal(r.repo, "Thrio/villa-bora", "the repo comes from the clone's own remote");
  assert.equal(r.kit, "installed");
  assert.equal(r.branch, "cms");

  assert.deepEqual(run.lines(), [
    "git remote get-url origin",
    "git status --porcelain",
    "git pull --ff-only",
    "git rev-parse --verify --quiet refs/heads/cms",
    "git switch -c cms",
    "npm ci --ignore-scripts",
    "npx playwright install chromium",
    "git add -A",
    "git diff --cached --quiet",
    `git commit -m New project from claude-cms ${kitVersion(kit)}`,
  ], "no gh --version, no gh auth status, no gh repo view, no clone");

  assert.ok(fs.existsSync(path.join(dir, LOCK)), "the kit is installed into the landing repo itself");
  assert.ok(fs.existsSync(path.join(dir, "PLAN.md")));
  assert.ok(fs.existsSync(path.join(dir, "app/page.tsx")), "the landing code is untouched");
  assert.ok(fs.existsSync(path.join(dir, "lib/copy.ts")), "and so is its copy in lib/ — nothing moved into src/");
  assert.ok(!fs.existsSync(path.join(dir, "src")), "no second repo and no src/ migration");
  assert.ok(!run.lines().some((l) => /\bpush\b/.test(l)), "new never pushes");
});

test("new syncs a landing clone that already has the kit, still without GitHub", () => {
  const kit = fakeKit(), home = tmp("home"), dir = landingClone();
  install(dir, { kit, scripts: false });
  fs.writeFileSync(path.join(kit, ".claude/commands/test.md"), "# /test v2\n");
  fs.writeFileSync(path.join(kit, "VERSION"), "1.3.0\n");

  const run = fakeRun({ fail: ["git diff --cached"], out: { "git remote get-url origin": "https://github.com/Thrio/villa-bora\n" } });
  const r = newProject("villa-bora", { kit, home, dir, run });

  assert.equal(r.kit, "synced", "a second run refreshes the kit instead of failing");
  assert.deepEqual(r.kitResult.updated, [".claude/commands/test.md"]);
  assert.equal(r.repo, "Thrio/villa-bora", "an https remote parses too");
  assert.ok(!run.lines().some((l) => l.startsWith("gh ")));
  assert.equal(r.committed, true);
});

test("new stops on a dirty landing repo before it touches anything", () => {
  const kit = fakeKit(), home = tmp("home"), dir = landingClone();
  const run = fakeRun({ out: { "git status --porcelain": " M app/page.tsx\n?? notes.md\n" } });

  assert.throws(() => newProject("villa-bora", { kit, home, dir, run }), /uncommitted changes/);
  assert.throws(() => newProject("villa-bora", { kit, home, dir, run: fakeRun({ out: { "git status --porcelain": " M app/page.tsx\n" } }) }), /commit or stash/);

  assert.ok(!fs.existsSync(path.join(dir, LOCK)), "the kit was not installed");
  assert.ok(!fs.existsSync(path.join(dir, "PLAN.md")), "and nothing was seeded");
  assert.ok(!run.lines().some((l) => /switch|add -A|commit|npm/.test(l)), "it stops before the branch, the kit and the commit");
});

test("new accepts a slug that is not the GitHub repo name, and says so", () => {
  const kit = fakeKit(), home = tmp("home"), dir = landingClone();
  const run = fakeRun({
    fail: ["git rev-parse", "git diff --cached"],
    out: { "git remote get-url origin": "git@github.com:kentech01/kbi-prishtine-web.git\n" },
  });
  const r = newProject("kbi-prishtine", { kit, home, dir, run });

  assert.equal(r.slugMatchesRemote, false, "the mismatch is reported, not fatal");
  assert.equal(r.repo, "kentech01/kbi-prishtine-web", "the remote is the truth about the repo");
  assert.equal(r.slug, "kbi-prishtine", "the slug stays the project name /start-implement is given");
  assert.equal(r.kit, "installed", "the run finished");
  assert.ok(!run.lines().some((l) => l.startsWith("gh ")), "nothing checked the slug against GitHub");
});

test("new without a dir still clones, and a clone of an empty folder is never dirty-checked", () => {
  const kit = fakeKit(), home = tmp("home");
  const run = fakeRun({
    fail: ["git rev-parse", "git diff --cached"],
    onClone: (d) => fs.mkdirSync(path.join(d, ".git"), { recursive: true }),
  });
  const r = newProject("acme", { kit, home, run });
  assert.equal(r.adopted, false);
  assert.equal(r.repo, "Thrio/acme", "with nothing on disk the slug names the repo to clone");
  assert.ok(run.lines().some((l) => l.startsWith("gh repo view")), "the gh prechecks still guard the clone path");
  assert.ok(!run.lines().includes("git status --porcelain"));
  assert.ok(!run.lines().includes("git pull --ff-only"));
});

test("remoteRepo reads owner/name out of every remote shape, and null out of nonsense", () => {
  assert.equal(remoteRepo("git@github.com:Thrio/villa-bora.git"), "Thrio/villa-bora");
  assert.equal(remoteRepo("https://github.com/Thrio/villa-bora.git"), "Thrio/villa-bora");
  assert.equal(remoteRepo("https://github.com/Thrio/villa-bora"), "Thrio/villa-bora");
  assert.equal(remoteRepo("ssh://git@github.com/Thrio/villa-bora.git"), "Thrio/villa-bora");
  assert.equal(remoteRepo("https://github.com/Thrio/villa-bora/"), "Thrio/villa-bora");
  assert.equal(remoteRepo(""), null);
  assert.equal(remoteRepo(null), null);
});

// ---------- flows: the new-site kit layered over the shared one ----------

/** A throwaway kit that ships both flows, so a flow test never depends on the real repo's contents. */
function fakeKitWithFlows() {
  const dir = fakeKit();
  const w = (rel, text) => {
    fs.mkdirSync(path.join(dir, "new-site", path.dirname(rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, "new-site", rel), text);
  };
  w("CLAUDE.md", "# new site entrypoint\n");
  w(".claude/commands/start-site.md", "# /start-site\n");
  w(".claude/rules/design-system.md", "# design system\n");
  w(".claude/rules/security.md", "# new-site security\n");       // overrides the shared one
  w("docs/design-flow.md", "# design flow\n");
  w("templates/DESIGN.md", "# DESIGN — kit [VERSION] on [date]\n");
  return dir;
}

const relOf = (files) => files.map((f) => f.rel);
const sourceOf = (files, rel) => files.find((f) => f.rel === rel)?.from;

test("the real kit ships both flows, and the new one owns only what differs", () => {
  assert.deepEqual(Object.keys(FLOWS).sort(), ["landing", "new-site"]);
  assert.equal(DEFAULT_FLOW, "landing");

  const ns = flowFiles("new-site");
  const owned = ns.filter((f) => f.from.includes(`${path.sep}new-site${path.sep}`)).map((f) => f.rel);
  assert.deepEqual(owned.sort(), [
    ".claude/commands/start-implement.md",
    ".claude/commands/start-site.md",
    ".claude/rules/design-system.md",
    ".claude/rules/multi-page.md",
    ".claude/rules/stack.md",
    "CLAUDE.md",
    "docs/design-flow.md",
  ], "the new kit owns its entrypoint, its two commands, its three rules and the design-flow doc");
});

test("the four unchanged commands are inherited, never a second copy on disk", () => {
  const ns = flowFiles("new-site");
  for (const c of ["test", "publish", "status", "fix"]) {
    const rel = `.claude/commands/${c}.md`;
    const from = sourceOf(ns, rel);
    assert.ok(from, `/${c} reaches a new-site project`);
    assert.ok(!from.includes(`${path.sep}new-site${path.sep}`), `/${c} comes from the shared root, so a fix lands in both kits at once`);
    assert.ok(!fs.existsSync(path.join(KIT, "new-site", rel)), `/${c} is not duplicated under new-site/`);
  }
  // Symlinks would have been the other way to do this, and walk() skips them — so a symlinked command
  // would be missing from the install entirely. Guard the reason, not just the result.
  for (const c of ["test", "publish", "status", "fix"]) {
    const link = path.join(KIT, "new-site", `.claude/commands/${c}.md`);
    assert.ok(!fs.existsSync(link), `no symlink stands in for /${c}`);
  }
});

test("a flow owns its own copy of a shared file when it ships one", () => {
  const kit = fakeKitWithFlows();
  const ns = flowFiles("new-site", kit);
  assert.match(fs.readFileSync(sourceOf(ns, ".claude/rules/security.md"), "utf8"), /new-site security/);
  const landing = flowFiles("landing", kit);
  assert.match(fs.readFileSync(sourceOf(landing, ".claude/rules/security.md"), "utf8"), /^# security/);
  assert.ok(!relOf(landing).includes("docs/design-flow.md"), "the landing flow does not carry the new kit's doc");
  assert.ok(!relOf(landing).some((r) => r.includes("start-site")), "nor its command");
});

test("the new flow seeds DESIGN.md on top of the shared templates", () => {
  const kit = fakeKitWithFlows();
  assert.deepEqual(flowSeeded("landing", kit).map((s) => s.to), ["PLAN.md", "STATE.md", ".env.example", "docs/editor-guide.md"]);
  assert.deepEqual(flowSeeded("new-site", kit).map((s) => s.to), ["PLAN.md", "STATE.md", ".env.example", "docs/editor-guide.md", "DESIGN.md"]);
});

test("install writes the flow into the lock and seeds its template with substitutions", () => {
  const kit = fakeKitWithFlows(), repo = tmp("repo");
  const r = install(repo, { kit, flow: "new-site" });

  assert.equal(r.flow, "new-site");
  const lock = JSON.parse(fs.readFileSync(path.join(repo, LOCK), "utf8"));
  assert.equal(lock.flow, "new-site", "the lock remembers the flow so sync never has to be told");

  assert.ok(fs.existsSync(path.join(repo, "DESIGN.md")), "DESIGN.md is seeded");
  const design = fs.readFileSync(path.join(repo, "DESIGN.md"), "utf8");
  assert.match(design, new RegExp(kitVersion(kit)), "[VERSION] is filled in");
  assert.doesNotMatch(design, /\[date\]/, "and so is [date]");

  assert.match(fs.readFileSync(path.join(repo, "CLAUDE.md"), "utf8"), /new site entrypoint/, "the new kit's entrypoint wins");
  assert.ok(fs.existsSync(path.join(repo, ".claude/commands/start-site.md")), "its own command is installed");
  assert.ok(fs.existsSync(path.join(repo, ".claude/commands/test.md")), "and the inherited one is too");
  assert.ok(fs.existsSync(path.join(repo, "docs/design-flow.md")), "the rules can reach the design-flow doc in the project");
  assert.ok(fs.existsSync(path.join(repo, "PLAN.md")), "the shared templates still seed");
});

test("a landing install carries neither the new kit's files nor its template", () => {
  const kit = fakeKitWithFlows(), repo = tmp("repo");
  install(repo, { kit });
  assert.ok(!fs.existsSync(path.join(repo, "DESIGN.md")));
  assert.ok(!fs.existsSync(path.join(repo, ".claude/commands/start-site.md")));
  assert.ok(!fs.existsSync(path.join(repo, "docs/design-flow.md")));
  assert.match(fs.readFileSync(path.join(repo, "CLAUDE.md"), "utf8"), /^# entrypoint/);
});

test("sync follows the project's own flow without being told", () => {
  const kit = fakeKitWithFlows(), repo = tmp("repo");
  install(repo, { kit, flow: "new-site" });

  fs.writeFileSync(path.join(kit, "new-site/.claude/rules/design-system.md"), "# design system v2\n");
  fs.writeFileSync(path.join(kit, "VERSION"), "1.1.0\n");
  const r = sync(repo, { kit });

  assert.equal(r.flow, "new-site");
  assert.ok(r.updated.includes(".claude/rules/design-system.md"), "the new kit's rule is refreshed");
  assert.deepEqual(r.removedInKit, [], "nothing of the new kit looks removed");
  assert.match(fs.readFileSync(path.join(repo, ".claude/rules/design-system.md"), "utf8"), /v2/);
});

test("a lock written before flows existed syncs as the landing flow", () => {
  const kit = fakeKitWithFlows(), repo = tmp("repo");
  install(repo, { kit });
  const file = path.join(repo, LOCK);
  const lock = JSON.parse(fs.readFileSync(file, "utf8"));
  delete lock.flow;
  fs.writeFileSync(file, JSON.stringify(lock, null, 2) + "\n");

  const r = sync(repo, { kit });
  assert.equal(r.flow, "landing");
  assert.ok(!fs.existsSync(path.join(repo, "DESIGN.md")), "and it does not grow the new kit's template");
});

test("check reports against the project's flow", () => {
  const kit = fakeKitWithFlows(), repo = tmp("repo");
  install(repo, { kit, flow: "new-site" });
  const r = check(repo, { kit });
  assert.equal(r.flow, "new-site");
  assert.deepEqual(r.missing, []);
  assert.deepEqual(r.localEdits, []);
});

test("an unknown flow is refused rather than silently installing the wrong kit", () => {
  const kit = fakeKitWithFlows(), repo = tmp("repo");
  assert.throws(() => install(repo, { kit, flow: "nope" }), /unknown flow/);
  assert.throws(() => flowFiles("nope", kit), /unknown flow/);
});

// ---------- new-site: a client from scratch ----------

test("new-site creates the repo, installs the new kit, commits on main, ends on cms, never pushes", () => {
  const kit = fakeKitWithFlows(), home = tmp("home");
  // `gh repo view` must FAIL here: this verb creates the repo, so it has to not exist yet.
  const run = fakeRun({ fail: ["gh repo view", "git diff --cached"] });
  const r = newSiteProject("acme", { kit, home, run });

  assert.equal(r.target, path.join(home, "thrio", "cms", "acme"));
  assert.equal(r.repo, "Thrio/acme");
  assert.equal(r.remote, "https://github.com/Thrio/acme.git");
  assert.equal(r.branch, "cms");
  assert.equal(r.flow, "new-site");
  assert.equal(r.created, true);

  assert.deepEqual(run.lines(), [
    "gh --version",
    "gh auth status",
    "gh repo view Thrio/acme --json name",
    "gh repo create Thrio/acme --private",
    "git init -b main",
    "git remote add origin https://github.com/Thrio/acme.git",
    "npm ci --ignore-scripts",
    "npx playwright install chromium",
    "git add -A",
    "git diff --cached --quiet",
    `git commit -m New site from claude-cms ${kitVersion(kit)}`,
    "git switch -c cms",
  ], "every check first, then repo → folder → kit → tools → commit → branch");

  assert.ok(!run.lines().some((l) => /\bpush\b/.test(l)), "new-site never pushes");
  assert.ok(fs.existsSync(path.join(r.target, LOCK)), "install() ran");
  assert.ok(fs.existsSync(path.join(r.target, "DESIGN.md")), "and DESIGN.md is waiting for /start-site");
  assert.ok(fs.existsSync(path.join(r.target, "docs/design-flow.md")));
  assert.match(fs.readFileSync(path.join(r.target, "CLAUDE.md"), "utf8"), /new site entrypoint/);

  const inTools = run.calls.filter((c) => /^(npm ci|npx playwright)/.test(c.line));
  assert.ok(inTools.every((c) => c.cwd === path.join(r.target, "tools")), "the tools install runs in tools/");
});

test("new-site stops before creating anything when a precondition fails", () => {
  const kit = fakeKitWithFlows(), home = tmp("home");
  const noRepo = (extra = []) => fakeRun({ fail: ["gh repo view", "git diff --cached", ...extra] });

  assert.throws(() => newSiteProject("acme", { kit, home, run: fakeRun({ fail: ["gh --version"] }) }), /gh is not installed/);
  assert.throws(() => newSiteProject("acme", { kit, home, run: fakeRun({ fail: ["gh auth"] }) }), /not authenticated/);
  assert.throws(() => newSiteProject("", { kit, home, run: noRepo() }), /usage/);
  assert.throws(() => newSiteProject("--force", { kit, home, run: noRepo() }), /not a repo name/);
  assert.throws(() => newSiteProject("acme", { kit, home, dir: path.join(kit, "inner"), run: noRepo() }), /outside the kit/);

  // The repo already exists: that is `new`'s job, not this one's.
  const exists = fakeRun({ fail: ["git diff --cached"] });
  assert.throws(() => newSiteProject("acme", { kit, home, run: exists }), /already exists/);
  assert.ok(!exists.lines().some((l) => l.startsWith("gh repo create")), "and nothing was created before it stopped");

  const busy = tmp("busy");
  fs.writeFileSync(path.join(busy, "notes.txt"), "mine\n");
  const busyRun = noRepo();
  assert.throws(() => newSiteProject("acme", { kit, home, dir: busy, run: busyRun }), /not empty and is not a git repo/);
  assert.ok(!busyRun.lines().some((l) => l.startsWith("gh repo create")));

  const cloned = tmp("cloned");
  fs.mkdirSync(path.join(cloned, ".git"), { recursive: true });
  assert.throws(() => newSiteProject("acme", { kit, home, dir: cloned, run: noRepo() }), /already a git repo/);
});
