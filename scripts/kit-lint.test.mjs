import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { lint, render, tokens, HIDDEN_UNICODE, hardcodedSrc, skillNames, SANITY_ORG, SANITY_ORG_FILES, ALWAYS_ON_LINES, COMMAND_TOKENS, KIT } from "./kit-lint.mjs";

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
