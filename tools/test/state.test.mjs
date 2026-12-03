import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { section, tableRows, liveRoutes, stageStatus, currentStage, report, render, isClean, STAGES } from "../state.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "cms-state-"));
const write = (root, rel, text) => { fs.mkdirSync(path.join(root, path.dirname(rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };

const PLAN_CONFIRMED = `# PLAN.md — Acme · CMS site

| | |
|---|---|
| Status | ✅ Confirmed |

## Overview

| Field | Value |
|---|---|
| Client | Acme |
| Live domain | acme.com |

## Band inventory → blocks

| Archetype | Component | Slots | Copy budget | Sanity block |
|---|---|---|---|---|
| hero | Hero.tsx | heading · media | 64 | heroBlock |

## Sitemap

| Page | Route | Status | Sections | Content source | Visitor action |
|---|---|---|---|---|---|
| Home | \`/\` | live | hero | Sanity page | call |
| About | \`/about\` | live | hero | Sanity page | read |
| Shop | \`/shop\` | deferred | — | — | — |

## Content model

| Type | Purpose | Key fields |
|---|---|---|
| page | every CMS page | title · slug · seo · sections[] |

Confirmed: ✅  ·  Date: 2026-12-03  ·  By: Hava

## Ops

| Field | Value |
|---|---|
| GitHub repo · branch | \`Thrio/acme\` · \`cms\` |
| Sanity project ID · dataset | abc123 · \`production\` |
`;

const STATE_INTAKE_OK = `# STATE.md

## Approvals

| What | Approved by | Date | Note |
|---|---|---|---|
| intake (plan + content model) | Hava | 2026-12-03 | ok |
| publish go-ahead (coordinator) | | | |

## Pages

| Route | Sections | Status | Rounds | Minutes | Note |
|---|---|---|---|---|---|
| | | | | | |

## Test runs

| Date | Commit | Result | BLOCKER | HIGH | axe | Editor path | Note |
|---|---|---|---|---|---|---|---|
| | | | | | | | |
`;

test("section returns only the lines under one heading", () => {
  const md = "## A\nalpha\n\n## B\nbeta\n### C\ngamma\n";
  assert.match(section(md, "A"), /alpha/);
  assert.ok(!section(md, "A").includes("beta"));
  assert.match(section(md, "B"), /beta/);
  assert.equal(section(md, "Nope"), "");
});

test("tableRows drops the header and the separator", () => {
  const rows = tableRows("| a | b |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |\n");
  assert.deepEqual(rows, [["1", "2"], ["3", "4"]]);
});

test("liveRoutes takes only the rows marked live", () => {
  assert.deepEqual(liveRoutes(PLAN_CONFIRMED), ["/", "/about"]);
});

test("an empty project is at the intake stage", () => {
  const root = tmp();
  const s = stageStatus(root);
  assert.equal(currentStage(s), "intake");
  assert.ok(s.intake.some((m) => /PLAN\.md missing/.test(m)));
});

test("[REQUIRED] blocks intake, and a later-stage placeholder does not", () => {
  const root = tmp();
  write(root, "PLAN.md", "| Client | [REQUIRED] |\n| Lighthouse | [after /publish] |\n");
  write(root, "STATE.md", STATE_INTAKE_OK);
  const s = stageStatus(root);
  assert.ok(s.intake.some((m) => /1 \[REQUIRED\]/.test(m)), "exactly the one real placeholder is counted");
});

test("a confirmed plan moves the project to the studio stage", () => {
  const root = tmp();
  write(root, "PLAN.md", PLAN_CONFIRMED);
  write(root, "STATE.md", STATE_INTAKE_OK);
  const s = stageStatus(root);
  assert.deepEqual(s.intake, []);
  assert.deepEqual(s.model, []);
  assert.equal(currentStage(s), "studio");
  assert.ok(s.studio.some((m) => /studio\/ missing/.test(m)));
});

test("mock fixtures are required before the wiring stage", () => {
  const root = tmp();
  write(root, "PLAN.md", PLAN_CONFIRMED);
  write(root, "STATE.md", STATE_INTAKE_OK);
  write(root, "studio/schemaTypes/page.ts", "export default {}\n");
  assert.ok(stageStatus(root).studio.some((m) => /mock/.test(m)));
  write(root, "src/sanity/mock/home.json", "{}");
  assert.deepEqual(stageStatus(root).studio, []);
  assert.equal(currentStage(stageStatus(root)), "wire");
});

test("pages stage needs a row for every live route", () => {
  const root = tmp();
  write(root, "PLAN.md", PLAN_CONFIRMED);
  write(root, "studio/schemaTypes/page.ts", "export default {}\n");
  write(root, "src/sanity/mock/home.json", "{}");
  for (const f of ["src/sanity/queries.ts", "src/sanity/client.ts", "src/app/sitemap.ts", "src/app/robots.ts", "public/_headers"]) write(root, f, "x");
  write(root, "STATE.md", STATE_INTAKE_OK.replace("| | | | | | |", "| `/` | hero | ok | 1 | 20 | |"));
  const s = stageStatus(root);
  assert.equal(currentStage(s), "pages");
  assert.ok(s.pages.some((m) => m.startsWith("/about:")), "the missing route is named");
  assert.ok(!s.pages.some((m) => m.startsWith("/shop")), "a deferred route is not required");
});

test("publish is blocked by PENDING, stand-ins and a missing go-ahead", () => {
  const root = tmp();
  write(root, "PLAN.md", PLAN_CONFIRMED);
  write(root, "STATE.md", STATE_INTAKE_OK);
  write(root, "src/app/page.tsx", "export default () => <p>[[PENDING: hours]]</p>;\n");
  fs.mkdirSync(path.join(root, "public/_peer"), { recursive: true });
  const s = stageStatus(root);
  assert.ok(s.publish.some((m) => /go-ahead/.test(m)));
  assert.ok(s.publish.some((m) => /\[\[PENDING\]\]/.test(m)));
  assert.ok(s.publish.some((m) => /_peer/.test(m)));
});

test("a clean test run must match the current commit", () => {
  const root = tmp();
  write(root, "PLAN.md", PLAN_CONFIRMED);
  const withRun = STATE_INTAKE_OK.replace("| | | | | | | | |", "| 2026-12-03 | deadbee | clean | 0 | 0 | 0 | ok | |");
  write(root, "STATE.md", withRun);
  // No git repo here, so there is no HEAD to compare with: a clean row is accepted.
  assert.deepEqual(stageStatus(root).test, []);
  write(root, "STATE.md", STATE_INTAKE_OK.replace("| | | | | | | | |", "| 2026-12-03 | deadbee | BLOCKER 2 | 2 | 1 | 0 | ok | |"));
  assert.ok(stageStatus(root).test.some((m) => /no clean/.test(m)));
});

test("the Studio must define its own validate and typegen scripts", () => {
  const base = () => {
    const root = tmp();
    write(root, "PLAN.md", PLAN_CONFIRMED);
    write(root, "STATE.md", STATE_INTAKE_OK);
    write(root, "studio/schemaTypes/page.ts", "export default {}\n");
    write(root, "src/sanity/mock/home.json", "{}");
    return root;
  };
  const pkg = (scripts) => JSON.stringify({ name: "studio", scripts });

  // No studio/package.json yet (phase E has not got there) — nothing to say about it.
  assert.deepEqual(stageStatus(base()).studio, []);

  let root = base();
  write(root, "studio/package.json", pkg({ dev: "sanity dev" }));
  assert.ok(stageStatus(root).studio.some((m) => /lacks script\(s\): validate, typegen/.test(m)));

  // typegen without the extract types the previous schema, or fails on the first run.
  root = base();
  write(root, "studio/package.json", pkg({ validate: "sanity schema validate", typegen: "sanity typegen generate" }));
  assert.ok(stageStatus(root).studio.some((m) => /schema extract/.test(m)));

  root = base();
  write(root, "studio/package.json", pkg({
    validate: "sanity schema validate",
    typegen: "sanity schema extract --enforce-required-fields --force && sanity typegen generate",
  }));
  assert.deepEqual(stageStatus(root).studio, []);
});

test("both repo layouts reach the pages stage — src/app and app/ at the root", () => {
  const WIRED = ["sanity/queries.ts", "sanity/client.ts", "app/sitemap.ts", "app/robots.ts"];
  for (const base of ["src", ""]) {
    const root = tmp();
    write(root, "PLAN.md", PLAN_CONFIRMED);
    write(root, "STATE.md", STATE_INTAKE_OK.replace("| | | | | | |", "| `/` | hero | ok | 1 | 20 | |"));
    write(root, "studio/schemaTypes/page.ts", "export default {}\n");
    write(root, "public/_headers", "x");
    write(root, path.posix.join(base, "sanity/mock/home.json"), "{}");
    for (const rel of WIRED) write(root, path.posix.join(base, rel), "x");
    const s = stageStatus(root);
    const where = base || "repo root";
    assert.deepEqual(s.studio, [], `${where}: fixtures found`);
    assert.deepEqual(s.wire, [], `${where}: wiring found`);
    assert.equal(currentStage(s), "pages", `${where}: reaches the pages stage`);
  }
});

test("a missing wire file is named in the repo's own layout", () => {
  const root = tmp();
  write(root, "PLAN.md", PLAN_CONFIRMED);
  write(root, "app/page.tsx", "export default () => null;\n");   // root layout, nothing wired yet
  assert.ok(stageStatus(root).wire.some((m) => m.startsWith("app/sitemap.ts")), "named without a src/ prefix");
  const srcRoot = tmp();
  write(srcRoot, "PLAN.md", PLAN_CONFIRMED);
  write(srcRoot, "src/app/page.tsx", "export default () => null;\n");
  assert.ok(stageStatus(srcRoot).wire.some((m) => m.startsWith("src/app/sitemap.ts")), "named with it");
});

test("[[PENDING]] is found in either layout", () => {
  for (const rel of ["src/app/page.tsx", "app/page.tsx", "lib/copy.ts"]) {
    const root = tmp();
    write(root, "PLAN.md", PLAN_CONFIRMED);
    write(root, "STATE.md", STATE_INTAKE_OK);
    write(root, rel, "export const x = \"[[PENDING: hours]]\";\n");
    assert.ok(stageStatus(root).publish.some((m) => /\[\[PENDING\]\]/.test(m)), `found in ${rel}`);
  }
});

test("isClean accepts only a Result cell that says clean", () => {
  for (const ok of ["clean", " Clean ", "**clean**", "`clean`", "__CLEAN__", "~~clean~~"]) {
    assert.equal(isClean(ok), true, `${JSON.stringify(ok)} should count as clean`);
  }
  for (const no of ["not clean", "NOT CLEAN", "**not clean**", "not-clean", "clean after 2 fixes", "unclean", "BLOCKER 2", "", null, undefined]) {
    assert.equal(isClean(no), false, `${JSON.stringify(no)} should not count as clean`);
  }
});

test("a 'not clean' test row does not open the publish gate", () => {
  const root = tmp();
  write(root, "PLAN.md", PLAN_CONFIRMED);
  const row = (result) => STATE_INTAKE_OK.replace("| | | | | | | | |", `| 2026-12-03 | deadbee | ${result} | 0 | 0 | 0 | ok | |`);

  write(root, "STATE.md", row("not clean"));
  assert.ok(stageStatus(root).test.some((m) => /no clean/.test(m)), "\"not clean\" must fail the gate");

  for (const result of ["clean", " Clean ", "**clean**"]) {
    write(root, "STATE.md", row(result));
    assert.deepEqual(stageStatus(root).test, [], `${JSON.stringify(result)} must pass the gate`);
  }
});

test("render always ends with a Next line and names the stage", () => {
  const root = tmp();
  write(root, "PLAN.md", PLAN_CONFIRMED);
  write(root, "STATE.md", STATE_INTAKE_OK);
  const text = render(report(root, { probe: false }));
  const lines = text.split("\n");
  assert.match(lines[0], /^claude-cms · stage: /);
  assert.match(lines.at(-1), /^Next: /);
  assert.ok(lines.length <= 12, `the summary stays short (got ${lines.length} lines)`);
});

test("the stage list is the documented pipeline", () => {
  assert.deepEqual(STAGES, ["intake", "model", "studio", "wire", "pages", "test", "publish"]);
});
