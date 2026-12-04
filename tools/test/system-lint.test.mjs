import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scan, render, findTokenFile, pxValues, SPACING_SCALE, RADIUS_FAMILY } from "../system-lint.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "cms-system-lint-"));
const write = (root, rel, text) => { fs.mkdirSync(path.join(root, path.dirname(rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
const has = (findings, check) => findings.some((f) => f.check === check);
const sev = (findings, check) => findings.find((f) => f.check === check)?.severity;

/** The token file every other check is measured against. */
const TOKENS = `@theme {
  --gutter: clamp(20px, 4.2vw, 72px);
  --space-24: 24px;
  --radius-card: 24px;
  --ink: #19212f;
  --surface: #f4f5f7;
  --ease-out: cubic-bezier(.19, .72, .14, 1);
  --text-body: 17px;
}
`;

/** A repo whose only style decision is the token file itself. */
function cleanRepo() {
  const root = tmp();
  write(root, "app/globals.css", TOKENS);
  write(root, "components/blocks/Hero.tsx", "export default () => <section className=\"p-24 rounded-[16px]\">Hi</section>;\n");
  return root;
}

test("findTokenFile picks the stylesheet that declares @theme", () => {
  const root = cleanRepo();
  write(root, "app/other.css", ".x { color: var(--ink); }\n");
  assert.equal(findTokenFile(root), "app/globals.css");
});

test("a repo with no token file is skipped, not failed", () => {
  const root = tmp();
  write(root, "app/page.tsx", "export default () => <p style={{ color: \"#ff0000\" }} />;\n");
  const r = scan(root);
  assert.equal(r.skipped, true);
  assert.equal(r.tokenFile, null);
  assert.equal(render(r).counts.BLOCKER, 0, "a repo with no design system yet must not block a run");
  assert.match(render(r).text, /Next: write the token file/);
});

test("the clean repo has no findings", () => {
  const r = scan(cleanRepo());
  assert.equal(r.skipped, false);
  assert.deepEqual(r.findings, []);
  assert.match(render(r).text, /Next: the site obeys its design system/);
});

test("a hex outside the token file is a BLOCKER, inside it is not", () => {
  const root = cleanRepo();
  write(root, "components/blocks/Band.tsx", "const s = { background: \"#112233\" };\n");
  const r = scan(root);
  assert.equal(sev(r.findings, "hex outside the token file"), "BLOCKER");
  assert.match(r.findings[0].detail, /components\/blocks\/Band\.tsx:1/);
  assert.match(r.findings[0].detail, /app\/globals\.css/, "the detail names where the colour should go");
});

test("an anchor, an id and a comment are not colours", () => {
  const root = cleanRepo();
  write(root, "components/Nav.tsx", "const a = <a href=\"#faq\">FAQ</a>;\n");
  write(root, "components/Note.tsx", "// the old palette used #abcdef\nexport default () => null;\n");
  write(root, "app/extra.css", "/* #fff was the page colour */\n.x { color: var(--ink); }\n");
  assert.equal(has(scan(root).findings, "hex outside the token file"), false);
});

test("a literal font-size is a BLOCKER; a type role is not", () => {
  const root = cleanRepo();
  write(root, "app/bad.css", ".h { font-size: 42px; }\n");
  write(root, "app/good.css", ".b { font-size: var(--text-body); }\n.i { font-size: inherit; }\n");
  const r = scan(root);
  assert.equal(sev(r.findings, "literal font-size"), "BLOCKER");
  assert.equal(r.findings.filter((f) => f.check === "literal font-size").length, 1);
  assert.match(r.findings[0].detail, /app\/bad\.css:1/);
});

test("a Tailwind arbitrary type value is a literal font-size", () => {
  const root = cleanRepo();
  write(root, "components/Card.tsx", "export default () => <h3 className=\"text-[17px] leading-[1.2]\">x</h3>;\n");
  const r = scan(root);
  assert.equal(r.findings.filter((f) => f.check === "literal font-size").length, 2);
  assert.equal(sev(r.findings, "literal font-size"), "BLOCKER");
});

test("a second easing family is a BLOCKER; the same one twice is not", () => {
  const same = cleanRepo();
  write(same, "app/more.css", ".x { transition: opacity 200ms cubic-bezier(.19,.72,.14,1); }\n");
  assert.equal(has(scan(same).findings, "second easing function"), false, "the declared family may be repeated");

  const second = cleanRepo();
  write(second, "app/more.css", ".x { transition: opacity 200ms cubic-bezier(.4,0,.2,1); }\n");
  const r = scan(second);
  assert.equal(sev(r.findings, "second easing function"), "BLOCKER");
  assert.match(r.findings.find((f) => f.check === "second easing function").detail, /app\/more\.css:1/);
});

test("spacing off the scale is a HIGH; the scale and a clamp() are not", () => {
  const root = cleanRepo();
  write(root, "app/bad.css", ".a { padding: 18px; }\n.b { gap: 24px; }\n.c { margin-inline-start: 96px; }\n");
  write(root, "app/ok.css", ".d { padding-block: clamp(56px, 8vh, 120px); }\n.e { gap: var(--space-24); }\n");
  const r = scan(root);
  const spacing = r.findings.filter((f) => f.check === "spacing off the scale");
  assert.equal(spacing.length, 1, "only 18px is off the scale");
  assert.equal(spacing[0].severity, "HIGH");
  assert.match(spacing[0].detail, /18px/);
});

test("a Tailwind arbitrary spacing value is checked too", () => {
  const root = tmp();
  write(root, "app/globals.css", TOKENS);
  write(root, "components/Band.tsx", "export default () => <div className=\"p-[18px] gap-[24px]\" />;\n");
  const spacing = scan(root).findings.filter((f) => f.check === "spacing off the scale");
  assert.equal(spacing.length, 1);
  assert.match(spacing[0].detail, /p-\[18px\]/);
});

test("a radius outside the family is a HIGH; the family and a pill are not", () => {
  const root = cleanRepo();
  write(root, "app/bad.css", ".a { border-radius: 20px; }\n");
  write(root, "app/ok.css", ".b { border-radius: 16px; }\n.c { border-radius: 9999px; }\n.d { border-radius: 50%; }\n");
  const r = scan(root);
  const radius = r.findings.filter((f) => f.check === "radius outside the family");
  assert.equal(radius.length, 1);
  assert.equal(radius[0].severity, "HIGH");
  assert.match(radius[0].detail, /20px/);
});

test("pxValues ignores anything inside clamp, min, max and calc", () => {
  assert.deepEqual(pxValues("18px"), [18]);
  assert.deepEqual(pxValues("clamp(20px, 4.2vw, 72px)"), []);
  assert.deepEqual(pxValues("calc(var(--header-top) + 64px + 16px)"), []);
  assert.deepEqual(pxValues("min(84vw, 420px) 18px"), [18]);
});

test("the invariants are the ones the rule file states", () => {
  assert.deepEqual(SPACING_SCALE, [0, 4, 8, 12, 16, 24, 32, 48, 64, 96]);
  assert.deepEqual(RADIUS_FAMILY, [0, 12, 16, 24]);
});

test("render counts, truncates and always ends with a next step", () => {
  const root = cleanRepo();
  for (let i = 0; i < 14; i++) write(root, `components/B${i}.tsx`, "const s = { background: \"#112233\" };\n");
  const r = scan(root);
  const out = render(r);
  assert.equal(out.counts.BLOCKER, 14);
  assert.match(out.text, /^system-lint · BLOCKER 14 · HIGH 0 · WARN 0 · tokens app\/globals\.css/);
  assert.match(out.text, /… 2 more in/);
  assert.match(out.text.split("\n").pop(), /^Next: /);
});

test("worst findings come first", () => {
  const root = cleanRepo();
  write(root, "app/a.css", ".a { padding: 18px; }\n");
  write(root, "app/b.css", ".b { color: #112233; }\n");
  const r = scan(root);
  assert.equal(r.findings[0].severity, "BLOCKER");
  assert.equal(r.findings.at(-1).severity, "HIGH");
});
