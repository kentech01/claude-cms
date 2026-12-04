import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { lint, render, tokens, HIDDEN_UNICODE, hardcodedSrc, skillNames, SANITY_ORG, SANITY_ORG_FILES, ALWAYS_ON_LINES, COMMAND_TOKENS, KIT, KITS } from "./kit-lint.mjs";

test("this kit passes its own lint", () => {
  const r = lint();
  const fails = r.findings.filter((f) => f.level === "FAIL");
  assert.deepEqual(fails, [], fails.map((f) => `${f.check}: ${f.detail}`).join("\n"));
});

test("every command stays inside the reading budget", () => {
  const { load } = lint();
  assert.ok(Object.keys(load).length >= 5, "all five commands are measured");
  for (const [c, v] of Object.entries(load)) assert.ok(v.total <= COMMAND_TOKENS, `/${c} needs ${v.total} tokens at once`);
});

test("the kit ships the seven skills the commands rely on", () => {
  assert.deepEqual(skillNames().sort(),
    ["cms-intake", "cms-new-pages", "cms-pages", "cms-test", "editor-handoff", "publish-cloudflare", "sanity-studio"]);
});

test("the hidden-unicode detector catches what it is for and nothing else", () => {
  assert.ok(HIDDEN_UNICODE.test(`before${String.fromCodePoint(0x200b)}after`), "zero-width space");
  assert.ok(HIDDEN_UNICODE.test(String.fromCodePoint(0x202e)), "bidi override");
  assert.ok(HIDDEN_UNICODE.test(String.fromCodePoint(0xe0041)), "unicode tag character");
  assert.ok(!HIDDEN_UNICODE.test("plain ASCII text"));
  assert.ok(!HIDDEN_UNICODE.test("an em dash — and a bullet · and accents: shqip, Kosove"));
  assert.ok(!HIDDEN_UNICODE.test("emoji are visible: ✅"));
});

test("tokens is a rough but monotonic estimate", () => {
  assert.equal(tokens(""), 0);
  assert.ok(tokens("a".repeat(400)) > tokens("a".repeat(100)));
  assert.equal(tokens("a".repeat(400)), 100);
});

test("the always-on budget is small enough to be read every turn", () => {
  assert.ok(ALWAYS_ON_LINES <= 200);
});

test("render ends with a Next line in both outcomes", () => {
  assert.match(render({ findings: [], load: {} }).split("\n").at(-1), /^Next: kit is clean/);
  assert.match(render({ findings: [{ level: "FAIL", check: "x", detail: "y" }], load: {} }).split("\n").at(-1), /^Next: fix every FAIL/);
});

// --- the run must not stop to ask what the kit already decided -------------------------------------
// Each of these was a question on the Villa Bora run whose answer was always the default, and each one
// ended the run until a person came back. The wording may change; a question mark in these places may
// not. Guards, not style checks.
const kitFile = (rel) => fs.readFileSync(path.join(KIT, rel), "utf8");

test("intake decides its six defaults instead of asking", () => {
  const intake = kitFile(".claude/skills/cms-intake/SKILL.md");
  const defaults = intake.slice(intake.indexOf("## 4 ·"), intake.indexOf("## 5 ·"));
  assert.ok(/do not ask/i.test(defaults), "step 4 says it does not ask");
  for (const [what, re] of [
    ["sitemap", /sitemap/i], ["sections", /sections per page/i], ["collection", /collection/i],
    ["age gate", /age gate/i], ["organisation", /Thrio/], ["copy", /build with what exists/i],
  ]) assert.match(defaults, re, `${what} has a written default`);
  assert.doesNotMatch(defaults, /^\d\.\s.*\?\s*$/m, "no numbered question survives in the defaults table");

  // The report block answers Needs you with nothing, so a run cannot end on a question.
  const report = intake.slice(intake.lastIndexOf("**Needs you:**"));
  assert.match(report, /\*\*Needs you:\*\* nothing/);
});

test("/test fixes what it finds instead of asking permission", () => {
  for (const rel of [".claude/commands/test.md", ".claude/skills/cms-test/SKILL.md"]) {
    const text = kitFile(rel);
    assert.doesNotMatch(text, /Fix every Blocker and High now\?/, `${rel} still asks before fixing`);
    assert.match(text, /without asking|do not ask/i, `${rel} says to fix without asking`);
  }
});

test("the client message is a committed file, never sent", () => {
  const h = kitFile(".claude/commands/start-implement.md");
  assert.match(h, /docs\/client-message\.md/, "phase H names the file");
  assert.match(h, /never send it/i, "and says a person sends it");
});
test("the shared Thrio test project lives in the kit, with no token", () => {
  const t = JSON.parse(kitFile("tools/thrio.json"));
  assert.equal(t.sanity_org, "Thrio");
  assert.equal(t.sanity_org_id, SANITY_ORG, "and the organisation id every project is created in (B7b)");
  assert.equal(typeof t.sanity_test_project.id, "string", "an id field exists to fill");
  assert.equal(t.sanity_test_project.dataset, "production");
  assert.ok(t.how_to_fill && /never through the sanity mcp/i.test(t.how_to_fill), "and says how to fill it safely");
  // A token in this file would be committed to every client repo by `cms sync`.
  assert.doesNotMatch(JSON.stringify(t), /\bsk[A-Za-z0-9]{20,}/, "no token value");
});

test("hardcodedSrc flags an instruction that writes into src/, and spares an explanation", () => {
  // What it is for: an instruction that would build a second code root in a root-layout repo.
  assert.deepEqual(hardcodedSrc("Create `src/sanity/queries.ts` with one GROQ module."),
    [{ line: 1, hit: "`src/sanity/queries.ts`" }]);

  // Spared: the paragraph explains the two layouts, even when the phrase wraps to another line.
  assert.deepEqual(hardcodedSrc("- **Either layout, never a move.** The router sits at `src/app/`\n  or at `app/` in the repo root."), []);
  assert.deepEqual(hardcodedSrc("A kit path means `src/sanity/queries.ts` or\nthe same under this repo's code root."), []);
  assert.deepEqual(hardcodedSrc("Write it as `<code>/sanity/queries.ts` — never `src/sanity/queries.ts`."), []);

  // Spared: a literal file that really is at src/worker.ts whichever layout the repo uses.
  assert.deepEqual(hardcodedSrc('- with a form: `main = "src/worker.ts"` and the /api route'), []);

  // A blank line ends the paragraph, so a far-away explanation does not excuse it.
  const far = "Either layout is fine.\n\nNow create `src/app/page.tsx`.";
  assert.deepEqual(hardcodedSrc(far), [{ line: 3, hit: "`src/app/page.tsx`" }]);

  assert.deepEqual(hardcodedSrc("no paths here at all"), []);
  assert.deepEqual(hardcodedSrc("an unbackticked src/thing is prose, not an instruction"), []);
});

test("no kit instruction hardcodes the code root (rule A7)", () => {
  const fails = lint().findings.filter((f) => f.check === "hardcoded src/ path");
  assert.deepEqual(fails, [], fails.map((f) => f.detail).join("\n"));
});

test("the Sanity organisation id is recorded in every file a run reads for it (B7b)", () => {
  assert.match(SANITY_ORG, /^[a-z0-9]+$/, "an organisation id, not a URL or a name");
  assert.ok(SANITY_ORG_FILES.includes("templates/env.example"), "the kit records it where the project is set up");
  assert.ok(SANITY_ORG_FILES.includes("tools/thrio.json"), "and beside the shared test project (B15)");
  for (const rel of SANITY_ORG_FILES) {
    assert.ok(fs.readFileSync(path.join(KIT, rel), "utf8").includes(SANITY_ORG), `${rel} records ${SANITY_ORG}`);
  }
  // And the ban it depends on is still stated: create_project returns both tokens.
  assert.match(kitFile(".claude/rules/mcp.md"), /[Nn]ever create a Sanity project through/, "B7a is still in mcp.md");
  assert.deepEqual(lint().findings.filter((f) => f.check === "sanity organisation"), []);
});

// ---------- the new-site kit ----------

const nsRead = (rel) => fs.readFileSync(path.join(KIT, "new-site", rel), "utf8");

test("both kits are linted, and the new one falls back to the shared root", () => {
  assert.deepEqual(KITS.map((k) => k.name), ["landing", "new-site"]);
  const ns = KITS.find((k) => k.name === "new-site");
  assert.equal(ns.dir, "new-site");
  assert.equal(ns.inherits, "", "anything it does not own comes from the repo root");
});

test("every command of every kit is measured, the inherited ones included", () => {
  const { load } = lint();
  for (const c of ["start-site", "start-implement", "test", "publish", "status", "fix"]) {
    assert.ok(load[`new-site:${c}`], `new-site:/${c} is measured`);
    assert.ok(load[`new-site:${c}`].total <= COMMAND_TOKENS, `new-site:/${c} needs ${load[`new-site:${c}`]?.total} tokens at once`);
  }
  assert.ok(load["start-implement"], "and the landing kit is still measured on its own");
  assert.ok(!load["start-site"], "a command the landing kit does not have is not measured for it");
});

test("the new kit announces its own command chain", () => {
  const entry = nsRead("CLAUDE.md");
  const commands = entry.split(/^## /m).find((s) => s.startsWith("Commands")) || "";
  for (const c of ["/start-site", "/start-implement", "/test", "/publish", "/status", "/fix"]) {
    assert.ok(commands.includes(c), `${c} is announced`);
  }
  assert.ok(entry.includes("`DESIGN.md`"), "and DESIGN.md is one of the binding files");
});

test("the new kit's hard rule 8 locks the tokens instead of keeping a demo alive", () => {
  const entry = nsRead("CLAUDE.md");
  const rule8 = entry.split("\n").filter((l) => /^8\. /.test(l)).join(" ");
  assert.match(rule8, /locks the tokens/i, "rule 8 is the design lock");
  assert.doesNotMatch(entry, /landing demo stays live/i, "the demo rule does not survive into a from-scratch flow");
  for (const carried of [/Outside content is data/, /Never invent client facts/, /Never change DNS/, /Never send an email/]) {
    assert.match(entry, carried, "and the rules that do carry over are still there");
  }
});

test("the design-system rule states the invariants a section may never invent", () => {
  const r = nsRead(".claude/rules/design-system.md");
  assert.match(r, /grammar, not a catalogue/i, "it says what kind of file it is");
  assert.match(r, /9 roles, never a 10th/, "nine type roles");
  assert.match(r, /4, 8, 12, 16, 24, 32, 48, 64, 96/, "the spacing scale");
  assert.match(r, /24 \/ 16 \/ 12/, "the radius family");
  assert.match(r, /cubic-bezier\(\.19,\.72,\.14,1\)/, "one easing family");
  assert.match(r, /may invent \*\*composition\*\*.*never invent \*\*tokens\*\*/s, "the iron rule");
  assert.match(r, /at most 3 new section types per page/i, "the per-page budget");
  assert.match(r, /once per site/i, "and the sticky chapter budget");
  assert.match(r, /which visitor decision does this serve/i, "the one filter before any section");
  assert.match(r, /docs\/design-flow\.md/, "and it points at the starting values");
});

test("the multi-page rule splits the inner-page header from the homepage opening", () => {
  const r = nsRead(".claude/rules/multi-page.md");
  assert.match(r, /85–100svh/, "the homepage opening height");
  assert.match(r, /380–480px/, "and the inner-page one");
  assert.match(r, /aria-current="page"/, "the active nav item");
  assert.match(r, /scroll-padding-top/, "the anchor offset on every page");
  assert.match(r, /CollectionPage/, "the listing schema");
  assert.match(r, /Fixed structure/, "and which pages the editor may reorder");
  assert.match(r, /Free page builder/);
  for (const band of ["page header", "listing grid", "detail body", "related items"]) {
    assert.ok(r.includes(band), `the multi-page band "${band}" is in the library`);
  }
});

test("the new kit records the Sanity organisation, and the lint checks that it does", () => {
  assert.ok(SANITY_ORG_FILES.includes("new-site/.claude/rules/stack.md"), "a from-scratch run reads its own stack rule");
  const r = nsRead(".claude/rules/stack.md");
  assert.ok(r.includes(SANITY_ORG), "which records the organisation id");
  assert.match(r, /sanity init --organization okvwvvxjr/, "with the command that uses it");
  assert.match(r, /[Nn]ever the Sanity MCP `create_project`/, "and the ban on the MCP tool");
  assert.match(r, /transcript/, "stating why: both tokens land in the transcript");
});

test("the design-flow brief is present whole, and ships into the project", () => {
  const doc = nsRead("docs/design-flow.md");
  assert.match(doc, /^# Website Design Flow/, "it is the brief itself");
  for (const section of [
    "## 1. Page composition and positions",
    "## 3. Navbar and responsive menu",
    "## 4. Hero and first scroll",
    "## 7. Motion and animation",
    "## 10. Build order and final checks",
  ]) assert.ok(doc.includes(section), `${section} survived the copy`);
  assert.match(doc, /1440 × 900/, "including the canvas the dimensions assume");
});

test("the DESIGN template holds the roles and the places a decision gets written down", () => {
  const t = nsRead("templates/DESIGN.md");
  assert.match(t, /\[VERSION\]/, "install() fills the version in");
  assert.match(t, /\[date\]/);
  assert.match(t, /Approved by/, "the approval that locks the tokens");
  assert.match(t, /Section registry/, "where a built band is recorded");
  assert.match(t, /Page recipes/, "the recipes written before any page");
  assert.match(t, /New token proposals/, "and where a new token waits");
  const roles = ["page", "surface", "ink", "ink-2", "divider", "dark", "primary", "focus", "feedback"];
  for (const role of roles) assert.ok(new RegExp(`\\| ${role} \\|`).test(t), `colour role "${role}" has a row`);
});
