#!/usr/bin/env node
// Does the site obey its design system? `check-site` answers "does it work?" — this answers "does it
// belong to the same site?".
//   node tools/system-lint.mjs              report
//   node tools/system-lint.mjs --json       the findings as JSON on stdout, for a machine
//   node tools/system-lint.mjs --dir <dir>  check that folder instead of the current one
//
// BLOCKER -> exit 1, so it is usable as a gate. The JSON is also written to
// .cms/checks/system-lint.json.
//
// The **token file** is the one place a hex, a font-size, an easing or a radius may be declared. Every
// other file reaches them through a token. A repo with no token file has no design system to check
// yet, so the run is skipped with a WARN and exit 0 — that is what keeps this tool safe in a kit whose
// tokens come from an approved landing page.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { writeJsonInside } from "./lib/paths.mjs";
import { sourceFiles } from "./preship.mjs";

const OUT = path.join(".cms", "checks");

/** The invariants, from `new-site/.claude/rules/design-system.md`. Nothing outside them is designed. */
export const SPACING_SCALE = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96];
export const RADIUS_FAMILY = [0, 12, 16, 24];

/** Files that can carry a style decision. Markdown, JSON and lockfiles cannot. */
const STYLED = /\.(css|scss|tsx|ts|jsx|js|mjs)$/;

/** Spacing declarations in CSS. A border width or a font-size is not spacing. */
const SPACING_DECL = /(^|[;{\s])(padding|margin|gap|row-gap|column-gap|inset|top|right|bottom|left)(-(top|right|bottom|left|inline|block)(-(start|end))?)?\s*:\s*([^;}]+)/gi;

/** Tailwind arbitrary values: `p-[18px]`, `gap-[18px]`, `rounded-[20px]`, `text-[17px]`. */
const ARBITRARY = /\b(p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y|rounded|rounded-[a-z]+|text|leading)-\[([^\]]+)\]/g;

/** A colour literal in a value position. `href="#faq"` and an `id` are not colours. */
const HEX = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g;
const HEX_NOT_A_COLOUR = /(href|id|xlink:href|aria-controls|aria-labelledby|anchor)\s*[=:]/i;

const CUBIC = /cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/g;
const FONT_SIZE = /(^|[;{\s])font-size\s*:\s*([^;}]+)/gi;
const RADIUS_DECL = /(^|[;{\s])border(-[a-z]+)?-radius\s*:\s*([^;}]+)/gi;

/** A comment line carries no style decision — an example in a comment is not a violation. */
const COMMENT = /^\s*(\/\/|\/\*|\*|<!--)/;

/** px lengths in a value, ignoring anything inside clamp() / min() / max() — those define a token. */
export function pxValues(value) {
  const bare = String(value).replace(/\b(?:clamp|min|max|calc)\([^()]*(?:\([^()]*\)[^()]*)*\)/g, " ");
  return [...bare.matchAll(/(-?\d*\.?\d+)px\b/g)].map((m) => Number(m[1]));
}

/** The file that declares the tokens: the stylesheet with Tailwind v4's `@theme`. */
export function findTokenFile(root) {
  const css = sourceFiles(root).filter((rel) => /\.css$/.test(rel));
  const withTheme = css.find((rel) => /@theme\b/.test(read(root, rel)));
  return withTheme || null;
}

const read = (root, rel) => { try { return fs.readFileSync(path.join(root, rel), "utf8"); } catch { return ""; } };
const normBezier = (m) => `cubic-bezier(${[m[1], m[2], m[3], m[4]].map((n) => String(Number(n))).join(",")})`;

/**
 * Every finding, worst first. `tokenFile` is exempt from the four "declared somewhere else" checks: it
 * is where a token is allowed to be a literal. The easing check is the exception — it counts the
 * distinct easing families across the whole repo, the token file included, because the invariant is
 * that there is exactly one.
 */
export function scan(root = process.cwd()) {
  const tokenFile = findTokenFile(root);
  if (!tokenFile) {
    return { skipped: true, tokenFile: null, findings: [{ severity: "WARN", check: "token file", detail: "no stylesheet declares `@theme`, so there is no design system to check yet — skipped" }] };
  }

  const F = [];
  const files = sourceFiles(root).filter((rel) => STYLED.test(rel));
  const easings = new Map();

  for (const rel of files) {
    const own = rel === tokenFile;
    const lines = read(root, rel).split("\n");

    for (const [i, line] of lines.entries()) {
      const at = `${rel}:${i + 1}`;
      // One easing family, counted everywhere — the token file declares it, nobody adds a second.
      for (const m of line.matchAll(CUBIC)) if (!easings.has(normBezier(m))) easings.set(normBezier(m), at);
      if (own || COMMENT.test(line)) continue;

      // 1 · a colour that is not a token
      if (!HEX_NOT_A_COLOUR.test(line)) {
        const hex = [...line.matchAll(HEX)].map((m) => m[0]);
        if (hex.length) F.push({ severity: "BLOCKER", check: "hex outside the token file", detail: `${at} — ${hex.slice(0, 3).join(" ")} is a colour declared outside \`${tokenFile}\`. Add the role there and use the token` });
      }

      // 2 · a font-size that is not one of the nine type roles
      for (const m of line.matchAll(FONT_SIZE)) {
        if (/var\(--/.test(m[2]) || /\b(inherit|initial|unset|revert)\b/.test(m[2])) continue;
        F.push({ severity: "BLOCKER", check: "literal font-size", detail: `${at} — \`font-size: ${m[2].trim()}\` is not bound to a type role. Use the role's token` });
      }
      for (const m of line.matchAll(ARBITRARY)) {
        const [, util, value] = m;
        if (!/^(text|leading)$/.test(util)) continue;
        if (/var\(--/.test(value)) continue;
        F.push({ severity: "BLOCKER", check: "literal font-size", detail: `${at} — \`${util}-[${value}]\` sets type outside the nine roles. Use the role's utility` });
      }

      // 4 · spacing off the scale
      for (const m of line.matchAll(SPACING_DECL)) {
        const value = m[7];
        if (/var\(--/.test(value)) continue;
        const off = pxValues(value).filter((n) => !SPACING_SCALE.includes(Math.abs(n)));
        if (off.length) F.push({ severity: "HIGH", check: "spacing off the scale", detail: `${at} — ${off.map((n) => `${n}px`).join(" ")} is not on 4/8/12/16/24/32/48/64/96. Use the nearest step` });
      }
      for (const m of line.matchAll(ARBITRARY)) {
        const [, util, value] = m;
        if (/^(rounded|text|leading)/.test(util) || /var\(--/.test(value)) continue;
        const off = pxValues(value).filter((n) => !SPACING_SCALE.includes(Math.abs(n)));
        if (off.length) F.push({ severity: "HIGH", check: "spacing off the scale", detail: `${at} — \`${util}-[${value}]\` is not on the spacing scale` });
      }

      // 5 · a radius outside the family
      for (const m of line.matchAll(RADIUS_DECL)) {
        const value = m[3];
        if (/var\(--/.test(value) || /(%|9999px|9999rem|calc)/.test(value)) continue;
        const off = pxValues(value).filter((n) => !RADIUS_FAMILY.includes(Math.abs(n)));
        if (off.length) F.push({ severity: "HIGH", check: "radius outside the family", detail: `${at} — ${off.map((n) => `${n}px`).join(" ")} is not 24/16/12. Pick one of the family` });
      }
      for (const m of line.matchAll(ARBITRARY)) {
        const [, util, value] = m;
        if (!/^rounded/.test(util) || /var\(--/.test(value) || /(%|9999|full)/.test(value)) continue;
        const off = pxValues(value).filter((n) => !RADIUS_FAMILY.includes(Math.abs(n)));
        if (off.length) F.push({ severity: "HIGH", check: "radius outside the family", detail: `${at} — \`${util}-[${value}]\` is not 24/16/12` });
      }
    }
  }

  // 3 · one easing family, never two. The token file's own family is the declared one, so it is named
  // first however the scan happened to reach it — the extras are what a person has to remove.
  if (easings.size > 1) {
    const entries = [...easings.entries()].sort((a, b) => Number(b[1].startsWith(`${tokenFile}:`)) - Number(a[1].startsWith(`${tokenFile}:`)));
    const [declared, ...extra] = entries;
    F.push({ severity: "BLOCKER", check: "second easing function", detail: `${easings.size} easing families: ${declared[0]} (${declared[1]}) is declared, and ${extra.map(([e, where]) => `${e} (${where})`).join(", ")} ${extra.length > 1 ? "are" : "is"} a second — one family only` });
  }

  const order = { BLOCKER: 0, HIGH: 1, WARN: 2 };
  F.sort((a, b) => order[a.severity] - order[b.severity]);
  return { skipped: false, tokenFile, findings: F };
}

export function render({ findings, tokenFile, skipped }) {
  const n = { BLOCKER: 0, HIGH: 0, WARN: 0 };
  for (const f of findings) n[f.severity] = (n[f.severity] || 0) + 1;
  const L = [`system-lint · BLOCKER ${n.BLOCKER} · HIGH ${n.HIGH} · WARN ${n.WARN}${tokenFile ? ` · tokens ${tokenFile}` : ""}`];
  for (const f of findings.slice(0, 12)) L.push(`  ${f.severity.padEnd(7)} ${f.check}: ${f.detail}`.slice(0, 200));
  if (findings.length > 12) L.push(`  … ${findings.length - 12} more in ${OUT}/system-lint.json`);
  L.push(skipped ? "Next: write the token file at /start-site Phase 1, then run this again."
    : n.BLOCKER ? "Next: move every BLOCKER into the token file — a section may invent composition, never tokens."
      : n.HIGH ? "Next: pull each HIGH onto the scale or the radius family, or propose the token in DESIGN.md."
        : "Next: the site obeys its design system — continue /test.");
  return { text: L.join("\n"), counts: n };
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const argv = process.argv.slice(2);
  const di = argv.indexOf("--dir");
  const target = di >= 0 && argv[di + 1] && !argv[di + 1].startsWith("--") ? path.resolve(argv[di + 1]) : process.cwd();
  try {
    const result = scan(target);
    const r = render(result);
    const json = { time: new Date().toISOString(), target, tokenFile: result.tokenFile, skipped: result.skipped, findings: result.findings, counts: r.counts };
    writeJsonInside(process.cwd(), path.join(OUT, "system-lint.json"), json);
    console.log(argv.includes("--json") ? JSON.stringify(json, null, 2) : r.text);
    process.exitCode = r.counts.BLOCKER ? 1 : 0;
  } catch (e) { console.error(`system-lint: ${String(e.message || e).split("\n")[0]}`); process.exitCode = 1; }
}
