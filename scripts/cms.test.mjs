import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { install, sync, check, mergeScripts, managedFiles, kitVersion, KIT, LOCK, KIT_SCRIPTS } from "./cms.mjs";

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
