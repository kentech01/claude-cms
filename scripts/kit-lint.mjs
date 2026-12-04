#!/usr/bin/env node
// Lint the kit itself. Run before every commit to claude-cms.
//   node scripts/kit-lint.mjs            report
//   node scripts/kit-lint.mjs --strict   exit 1 on any FAIL
//   node scripts/kit-lint.mjs --load     show the reading budget per command
//
// Checks: every command and skill named anywhere resolves · the always-on file stays small ·
// each command's reading stays inside the budget · no hidden Unicode instructions in kit files ·
// skill frontmatter is complete · the deny list keeps the rules that cannot be lost ·
// no instruction hardcodes `src/` where it means the repo's code root (rule A7) ·
// the Sanity organisation id is still recorded where a run will find it (rule B7b).
//
// It runs the per-command checks **once per kit**. A kit is a flow: its own entrypoint, commands and
// rules layered over the shared ones, exactly as `cms.mjs` installs them — so the lint sees what a
// client repo actually gets, including the four commands the new kit inherits rather than duplicates.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const ALWAYS_ON_LINES = 200;   // CLAUDE.md is read on every turn
// Budget for what has to be in context at once: the command, CLAUDE.md, every rule it names, and the
// largest single skill it names. A command's skills run one phase at a time, so they are not summed.
export const COMMAND_TOKENS = 8000;

/**
 * The kits this repo ships. `dir` is where a kit's own files live ("" is the repo root) and `inherits`
 * is the root it falls back to for anything it does not own. Keep this in step with `FLOWS` in
 * `scripts/cms.mjs`: that decides what gets installed, this decides what gets linted.
 */
export const KITS = [
  { name: "landing", dir: "" },
  { name: "new-site", dir: "new-site", inherits: "" },
];

/** Directories that hold another kit, so the root kit never counts their files as its own. */
const KIT_DIRS = KITS.map((k) => k.dir).filter(Boolean);

/** Rough token count — 4 characters per token is close enough for a budget. */
export const tokens = (text) => Math.ceil(text.length / 4);

const read = (rel) => { try { return fs.readFileSync(path.join(KIT, rel), "utf8"); } catch { return ""; } };
const exists = (rel) => fs.existsSync(path.join(KIT, rel));

function kitFiles(rel = "", out = []) {
  const full = path.join(KIT, rel);
  if (!fs.existsSync(full)) return out;
  for (const e of fs.readdirSync(full, { withFileTypes: true })) {
    const next = rel ? `${rel}/${e.name}` : e.name;
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) { if (!/^(node_modules|\.git|dist|\.cms)$/.test(e.name)) kitFiles(next, out); }
    else if (e.isFile()) out.push(next);
  }
  return out;
}

/** The files a kit owns, as kit-relative paths — its own directory only, never another kit's. */
function ownFiles(kit, all = kitFiles()) {
  if (!kit.dir) return all.filter((f) => !KIT_DIRS.some((d) => f === d || f.startsWith(`${d}/`)));
  return all.filter((f) => f.startsWith(`${kit.dir}/`)).map((f) => f.slice(kit.dir.length + 1));
}

/** The roots a kit resolves a path against, nearest first. */
const kitRoots = (kit) => [kit.dir, ...(kit.inherits === undefined ? [] : [kit.inherits])];

/** A kit-relative path as a repo-relative one, from the nearest root that holds it. null when none. */
function kitResolve(kit, rel) {
  for (const root of kitRoots(kit)) {
    const repoRel = root ? `${root}/${rel}` : rel;
    if (exists(repoRel)) return repoRel;
  }
  return null;
}

const kitRead = (kit, rel) => { const r = kitResolve(kit, rel); return r ? read(r) : ""; };

/** Every entry of one of the kit's `.claude` folders, own and inherited, deduplicated by name. */
function kitEntries(kit, folder, keep = (f) => f.endsWith(".md")) {
  const out = new Set();
  for (const root of kitRoots(kit)) {
    const dir = path.join(KIT, root ? `${root}/.claude/${folder}` : `.claude/${folder}`);
    if (!fs.existsSync(dir)) continue;
    for (const e of fs.readdirSync(dir)) if (keep(e)) out.add(e);
  }
  return [...out].sort();
}

const kitCommands = (kit) => kitEntries(kit, "commands").map((f) => f.replace(/\.md$/, ""));
const kitSkills = (kit) => kitEntries(kit, "skills", () => true).filter((d) => kitResolve(kit, `.claude/skills/${d}/SKILL.md`));

// Invisible characters that can carry instructions inside a rule file: zero-width marks, bidi
// overrides and the Unicode tag block. Built from code points so this source stays plain ASCII.
const HIDDEN_RANGES = [[0x200b, 0x200f], [0x202a, 0x202e], [0x2060, 0x2064], [0x2066, 0x2069], [0xfeff, 0xfeff], [0xe0000, 0xe007f]];
export const HIDDEN_UNICODE = new RegExp(`[${HIDDEN_RANGES.map(([a, b]) => `\\u{${a.toString(16)}}-\\u{${b.toString(16)}}`).join("")}]`, "u");

/**
 * Real fixed paths that happen to start with `src/` and are *not* code-root paths. The form Worker
 * lives at `src/worker.ts` in the landing repos whichever layout they use, because wrangler's `main`
 * names a literal file.
 */
export const LAYOUT_LITERAL = ["src/worker.ts"];

/**
 * The one Sanity organisation every client project is created in (rule B7b), and the files a run reads
 * to find it. If it is not in all of them, a project can be created outside the organisation — which
 * nobody notices until the team cannot see the client's dataset. Every kit needs its own entry: a
 * from-scratch run reads `new-site/.claude/rules/stack.md`, never the landing flow's.
 */
export const SANITY_ORG = "okvwvvxjr";
export const SANITY_ORG_FILES = ["templates/env.example", "tools/thrio.json", ".claude/skills/sanity-studio/SKILL.md", ".claude/rules/mcp.md", ".claude/rules/security.md", "new-site/.claude/rules/stack.md"];

/**
 * A line may say `src/` when it is explaining the two layouts rather than telling the agent where to
 * write. These are the phrases that mark it as an explanation.
 */
export const LAYOUT_EXPLAINED = /<code>\/|code root|either layout|both layouts|both repo layouts/i;

/**
 * Every backticked path in `text` that hardcodes `src/` where it means the repo's code root.
 * The unit is the paragraph, not the line: prose wraps, so "either layout" can sit one line above the
 * path it explains. A paragraph that explains both layouts, and a literal path from LAYOUT_LITERAL,
 * are both fine.
 */
export function hardcodedSrc(text) {
  const lines = String(text).split("\n");
  const out = [];
  for (const [i, line] of lines.entries()) {
    const hits = [...line.matchAll(/`[^`]*?src\/[^`]*`/g)].map((m) => m[0]);
    if (!hits.length) continue;
    if (hits.every((h) => LAYOUT_LITERAL.some((lit) => h.includes(lit)))) continue;
    let a = i, b = i;
    while (a > 0 && lines[a - 1].trim()) a--;
    while (b < lines.length - 1 && lines[b + 1].trim()) b++;
    if (LAYOUT_EXPLAINED.test(lines.slice(a, b + 1).join(" "))) continue;
    out.push({ line: i + 1, hit: hits[0] });
  }
  return out;
}

/** Skill names the kit actually ships. */
export function skillNames(root = KIT) {
  const dir = path.join(root, ".claude/skills");
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, "SKILL.md"))) : [];
}

export function lint() {
  const F = [];
  const add = (level, check, detail) => F.push({ level, check, detail });
  const files = kitFiles();
  const load = {};

  for (const kit of KITS) {
    const own = ownFiles(kit, files);
    const where = (rel) => (kit.dir ? `${kit.dir}/${rel}` : rel);
    const tag = kit.name === "landing" ? "" : `${kit.name}:`;

    // 1 · commands named in this kit's CLAUDE.md all exist, own or inherited
    const entry = kitRead(kit, "CLAUDE.md");
    const commandsSection = entry.split(/^## /m).find((s) => s.startsWith("Commands")) || "";
    const named = [...commandsSection.matchAll(/`\/([a-z-]+)/g)].map((m) => m[1]);
    const commands = kitCommands(kit);
    for (const c of new Set(named)) if (!commands.includes(c)) add("FAIL", "command missing", `${where("CLAUDE.md")} names /${c} but no kit file resolves .claude/commands/${c}.md`);
    for (const c of commands) if (!named.includes(c)) add("WARN", "command not announced", `/${c} resolves for the ${kit.name} kit but ${where("CLAUDE.md")}'s Commands section does not list it`);

    // 2 · every rule and skill referenced from a command or skill this kit owns resolves
    const skills = kitSkills(kit);
    for (const rel of own.filter((f) => /^\.claude\/.*\.md$/.test(f))) {
      const text = kitRead(kit, rel);
      for (const m of text.matchAll(/`\.claude\/rules\/([a-z-]+\.md)`/g)) {
        if (!kitResolve(kit, `.claude/rules/${m[1]}`)) add("FAIL", "rule missing", `${where(rel)} → .claude/rules/${m[1]} (not in the ${kit.name} kit)`);
      }
      for (const line of text.split("\n")) {
        if (!/\bskills?\b/i.test(line)) continue;
        for (const m of line.matchAll(/`([a-z][a-z-]{2,})`/g)) {
          if (skills.includes(m[1]) || /\.(md|mjs|json|ts|tsx)$/.test(m[1]) || m[1].includes("/")) continue;
          if (/^(cms|sanity|publish|editor|design|build)-/.test(m[1])) add("FAIL", "skill missing", `${where(rel)} → skill ${m[1]} does not exist`);
        }
      }
    }

    // 3 · the always-on file stays small
    if (!entry) add("FAIL", "no entrypoint", `${where("CLAUDE.md")} is missing`);
    else {
      const lines = entry.split("\n").length;
      if (lines > ALWAYS_ON_LINES) add("FAIL", "always-on too long", `${where("CLAUDE.md")} is ${lines} lines (budget ${ALWAYS_ON_LINES}) — it is read on every turn`);
    }

    // 4 · per-command reading budget, measured against this kit's own entrypoint
    for (const c of commands) {
      const rel = `.claude/commands/${c}.md`;
      const text = kitRead(kit, rel);
      const always = new Set([rel, "CLAUDE.md"]);
      for (const m of text.matchAll(/`\.claude\/rules\/([a-z-]+\.md)`/g)) always.add(`.claude/rules/${m[1]}`);
      const namedSkills = new Set();
      for (const m of text.matchAll(/`([a-z][a-z-]{2,})`/g)) if (skills.includes(m[1])) namedSkills.add(`.claude/skills/${m[1]}/SKILL.md`);
      const base = [...always].reduce((n, r) => n + tokens(kitRead(kit, r)), 0);
      const biggestSkill = [...namedSkills].reduce((n, r) => Math.max(n, tokens(kitRead(kit, r))), 0);
      const total = base + biggestSkill;
      const sum = base + [...namedSkills].reduce((n, r) => n + tokens(kitRead(kit, r)), 0);
      load[`${tag}${c}`] = { total, sum, files: [...always, ...namedSkills] };
      if (total > COMMAND_TOKENS) add("FAIL", "command reads too much", `${tag}/${c} needs ~${total} tokens at once (budget ${COMMAND_TOKENS}): ${[...always].join(", ")} + the largest of ${[...namedSkills].join(", ") || "no skill"}`);
    }
  }

  // 5 · hidden Unicode anywhere in the kit's text files, both kits included
  for (const rel of files.filter((f) => /\.(md|mjs|json|jsonc|txt)$/.test(f))) {
    const text = read(rel);
    if (HIDDEN_UNICODE.test(text)) {
      const line = text.split("\n").findIndex((l) => HIDDEN_UNICODE.test(l)) + 1;
      add("FAIL", "hidden unicode", `${rel}:${line} contains zero-width or bidi characters — a known way to hide instructions in a rule file`);
    }
  }

  // 6 · skill frontmatter
  for (const rel of files.filter((f) => /(^|\/)\.claude\/skills\/[^/]+\/SKILL\.md$/.test(f))) {
    const parts = rel.split("/");
    const folder = parts[parts.length - 2];
    const text = read(rel);
    const fm = text.startsWith("---") ? text.slice(3, text.indexOf("\n---", 3)) : "";
    if (!fm) { add("FAIL", "skill frontmatter", `${rel} has no frontmatter`); continue; }
    const name = (fm.match(/^name:\s*(.+)$/m) || [])[1]?.trim();
    if (name !== folder) add("FAIL", "skill name", `${rel}: name "${name}" ≠ folder "${folder}"`);
    if (!/^description:/m.test(fm)) add("FAIL", "skill description", `${rel} has no description — it is what makes the skill findable`);
  }

  // 7 · the deny list keeps what must never be lost. One settings file, shared by every kit.
  try {
    const deny = JSON.parse(read(".claude/settings.json")).permissions.deny.join(" ");
    for (const must of ["git push", "rm -rf", "git reset --hard", "npm audit fix", "gh auth logout", "Read(.env)"]) {
      if (!deny.includes(must)) add("FAIL", "deny list", `.claude/settings.json no longer denies "${must}"`);
    }
  } catch { add("FAIL", "deny list", ".claude/settings.json is missing or has no permissions.deny"); }

  // 8 · layout-neutral paths (rule A7, mandatory since 1.3.0)
  //
  // The landing repos keep `app/`, `components/` and `lib/` at the root. An instruction that says
  // "create src/sanity/queries.ts" makes the agent build a second code root beside the real one — two
  // routers in one repo — so a kit path that means the code root is written `<code>/`.
  for (const rel of files.filter((f) => /(^|\/)\.claude\/.*\.md$/.test(f) || /(^|\/)CLAUDE\.md$/.test(f))) {
    for (const { line, hit } of hardcodedSrc(read(rel))) {
      add("FAIL", "hardcoded src/ path", `${rel}:${line} — write it as \`<code>/…\` (the repo's code root), or explain both layouts in the same paragraph: ${hit}`);
    }
  }

  // 9 · the Sanity organisation id is recorded (rule B7b)
  for (const rel of SANITY_ORG_FILES) {
    if (!exists(rel)) { add("FAIL", "sanity organisation", `${rel} is missing — it records the organisation id`); continue; }
    if (!read(rel).includes(SANITY_ORG)) {
      add("FAIL", "sanity organisation", `${rel} no longer records organisation ${SANITY_ORG} — a client project could be created outside it (B7b)`);
    }
  }

  // 10 · shell discipline in the docs: a chained command teaches the wrong habit
  for (const rel of files.filter((f) => /(^|\/)\.claude\/(commands|skills)\/.*\.md$/.test(f))) {
    for (const [i, line] of read(rel).split("\n").entries()) {
      if (!/&&|\|\||\$\(/.test(line)) continue;
      if (/npm run .*&&.*npm run/.test(line)) continue;            // documented verify script
      // A chain inside a package.json script is the rule, not a breach of it: that is where the kit
      // puts multi-step work so a call stays plain. Exempt a JSON script line — `"name": "a && b"`.
      if (/^\s*"[\w:.\-]+"\s*:\s*".*"\s*,?\s*$/.test(line)) continue;
      add("WARN", "chained command in the docs", `${rel}:${i + 1} — one plain command per call`);
    }
  }

  return { findings: F, load };
}

export function render({ findings, load }, { showLoad = false } = {}) {
  const fails = findings.filter((f) => f.level === "FAIL");
  const warns = findings.filter((f) => f.level === "WARN");
  const L = [`kit-lint · FAIL ${fails.length} · WARN ${warns.length} · kits ${KITS.map((k) => k.name).join(", ")}`];
  for (const f of [...fails, ...warns].slice(0, 20)) L.push(`  ${f.level.padEnd(4)} ${f.check}: ${f.detail}`.slice(0, 200));
  if (findings.length > 20) L.push(`  … ${findings.length - 20} more`);
  if (showLoad) {
    L.push("", `reading per command — at once / whole run (budget ${COMMAND_TOKENS} at once):`);
    for (const [c, v] of Object.entries(load).sort((a, b) => b[1].total - a[1].total)) L.push(`  ${c.padEnd(26)} ~${String(v.total).padStart(5)} / ${String(v.sum).padStart(5)} tokens · ${v.files.length} file(s)`);
  }
  L.push(fails.length ? "Next: fix every FAIL before committing to the kit." : "Next: kit is clean — commit, tag, then node scripts/release-zip.mjs.");
  return L.join("\n");
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const r = lint();
  console.log(render(r, { showLoad: process.argv.includes("--load") }));
  const fails = r.findings.filter((f) => f.level === "FAIL").length;
  process.exitCode = process.argv.includes("--strict") && fails ? 1 : 0;
}
