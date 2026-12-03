#!/usr/bin/env node
// Build the install zip for the Thrio OS Drive folder — always from a clean, tagged commit,
// so a copy on Drive can never silently drift from the repo.
//
//   node scripts/release-zip.mjs            (refuses on a dirty tree or an untagged commit)
//   node scripts/release-zip.mjs --allow-dirty
//
// Writes dist/claude-cms-<version>-<sha>.zip and prints what to do with it.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const git = (...args) => execFileSync("git", args, { cwd: KIT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

export function preflight({ allowDirty = false } = {}) {
  const problems = [];
  const version = fs.readFileSync(path.join(KIT, "VERSION"), "utf8").trim();
  let sha = "unknown", tag = null, dirty = "";
  try { sha = git("rev-parse", "--short", "HEAD"); } catch { problems.push("not a git checkout"); }
  try { dirty = git("status", "--porcelain"); } catch { /* reported above */ }
  if (dirty && !allowDirty) problems.push("working tree is dirty — commit first, or pass --allow-dirty for a test build");
  try { tag = git("describe", "--exact-match", "--tags", "HEAD"); } catch { problems.push(`HEAD has no tag — tag the release first: git tag v${version}`); }
  if (tag && tag.replace(/^v/, "") !== version) problems.push(`tag ${tag} does not match VERSION ${version}`);
  return { version, sha, tag, problems };
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const allowDirty = process.argv.includes("--allow-dirty");
  const p = preflight({ allowDirty });
  if (p.problems.length) {
    for (const m of p.problems) console.error(`release-zip: ${m}`);
    if (!allowDirty) process.exit(1);
  }
  const name = `claude-cms-${p.version}-${p.sha}.zip`;
  const out = path.join(KIT, "dist", name);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.rmSync(out, { force: true });
  // git archive takes exactly what is committed — no node_modules, no .env, no stray local files.
  execFileSync("git", ["archive", "--format=zip", "-o", out, allowDirty ? "HEAD" : (p.tag || "HEAD")], { cwd: KIT, stdio: "inherit" });
  const kb = Math.round(fs.statSync(out).size / 1024);
  console.log(`built dist/${name} (${kb} KB) from ${p.tag || p.sha}`);
  console.log("Next: upload it to Thrio OS → /new-project (skill) → claude-cms, and delete the previous zip so nobody installs a stale copy.");
  console.log(`      The repo stays the source of truth: kentech01/claude-cms @ ${p.tag || p.sha}`);
}
