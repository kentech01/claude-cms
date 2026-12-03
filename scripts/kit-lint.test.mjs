import { test } from "node:test";
import assert from "node:assert/strict";
import { lint, render, tokens, HIDDEN_UNICODE, skillNames, ALWAYS_ON_LINES, COMMAND_TOKENS } from "./kit-lint.mjs";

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

test("the kit ships the six skills the commands rely on", () => {
  assert.deepEqual(skillNames().sort(), ["cms-intake", "cms-pages", "cms-test", "editor-handoff", "publish-cloudflare", "sanity-studio"]);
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
