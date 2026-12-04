import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scan, render, looksSecret, sourceFiles, sanityTokens, judgeAudit, auditFindings } from "../preship.mjs";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "cms-preship-"));
const write = (root, rel, text) => { fs.mkdirSync(path.join(root, path.dirname(rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
const has = (findings, check) => findings.some((f) => f.check === check);
const sev = (findings, check) => findings.find((f) => f.check === check)?.severity;

const GOOD_HEADERS = `/*
  Content-Security-Policy: default-src 'self'
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=()
`;

/** A repo that should pass everything preship can check without a package.json. */
function cleanRepo() {
  const root = tmp();
  write(root, "public/_headers", GOOD_HEADERS);
  write(root, "src/app/page.tsx", "export default () => <p>Hello</p>;\n");
  write(root, ".env.example", "NEXT_PUBLIC_SITE_URL=\nTURNSTILE_SECRET_KEY=\n");
  return root;
}

test("looksSecret separates real-looking credentials from placeholders", () => {
  assert.ok(looksSecret("sk" + "A".repeat(40)));
  assert.ok(looksSecret("eyJhbGciOiJIUzI1NiJ9.payload"));
  assert.ok(looksSecret("a".repeat(48)), "long hex-looking value");
  assert.ok(!looksSecret(""));
  assert.ok(!looksSecret("your-project-id"));
  assert.ok(!looksSecret("abc123"), "short values are not secrets");
  assert.ok(!looksSecret("${SANITY_TOKEN}"));
});

test("sourceFiles prunes dependency and build folders", () => {
  const root = tmp();
  write(root, "src/a.ts", "x");
  write(root, "node_modules/pkg/index.js", "x");
  write(root, "out/index.html", "x");
  write(root, ".cms/checks/site-check.json", "{}");
  const files = sourceFiles(root);
  assert.deepEqual(files, ["src/a.ts"]);
});

test("a clean repo produces no BLOCKER", () => {
  const f = scan(cleanRepo());
  assert.equal(f.filter((x) => x.severity === "BLOCKER").length, 0, JSON.stringify(f));
});

test("missing or incomplete security headers are a BLOCKER", () => {
  const root = cleanRepo();
  fs.rmSync(path.join(root, "public/_headers"));
  assert.ok(has(scan(root), "No public/_headers"));

  write(root, "public/_headers", "/*\n  X-Content-Type-Options: nosniff\n");
  const f = scan(root);
  assert.ok(has(f, "Missing security header"));
  assert.ok(f.filter((x) => x.check === "Missing security header").length >= 4);
});

test("a secret-looking NEXT_PUBLIC_ variable is a BLOCKER, a known-safe one is not", () => {
  const root = cleanRepo();
  write(root, "src/lib/cfg.ts", "export const k = process.env.NEXT_PUBLIC_SANITY_API_TOKEN = 'x';\n");
  assert.ok(has(scan(root), "Secret-looking public variable"));

  const ok = cleanRepo();
  write(ok, "src/lib/cfg.ts", "const id = NEXT_PUBLIC_SANITY_PROJECT_ID = 'abc123';\nconst t = NEXT_PUBLIC_TURNSTILE_SITE_KEY = '0x4AAA';\n");
  assert.ok(!has(scan(ok), "Secret-looking public variable"));
});

test(".env.example must hold names only", () => {
  const root = cleanRepo();
  write(root, ".env.example", `NEXT_PUBLIC_SITE_URL=sk${"B".repeat(40)}\n`);
  assert.ok(has(scan(root), "Value in .env.example"));
});

test("a deploy hook URL or a Sanity token in the repo is a BLOCKER", () => {
  const root = cleanRepo();
  write(root, "docs/notes.md", "hook: https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/abc12345-def\n");
  assert.ok(has(scan(root), "Deploy hook URL in the repo"));

  const other = cleanRepo();
  write(other, "studio/scripts/seed.ts", `const token = "sk${"C".repeat(30)}";\n`);
  assert.ok(has(scan(other), "Sanity token in the repo"));
});

test("dangerouslyAllowSVG is a BLOCKER", () => {
  const root = cleanRepo();
  write(root, "next.config.ts", "export default { images: { dangerouslyAllowSVG: true } };\n");
  assert.ok(has(scan(root), "dangerouslyAllowSVG"));
});

test("stand-ins block, and PENDING is HIGH during the build but a BLOCKER at handoff", () => {
  const root = cleanRepo();
  fs.mkdirSync(path.join(root, "public/_peer"), { recursive: true });
  write(root, "src/app/page.tsx", "export default () => <p>[[PENDING: hours]]</p>;\n");
  assert.ok(has(scan(root), "Reference stand-ins"));
  assert.equal(sev(scan(root), "Pending content"), "HIGH");
  assert.equal(sev(scan(root, { handoff: true }), "Pending content"), "BLOCKER");
});

test("the handoff export must not carry internal files, and must carry the guide", () => {
  const root = cleanRepo();
  write(root, "PLAN.md", "# plan\n");
  write(root, "tools/state.mjs", "// x\n");
  const f = scan(root, { handoff: true });
  const internal = f.filter((x) => x.check === "Internal file in the export").map((x) => x.detail);
  assert.ok(internal.some((d) => d.startsWith("PLAN.md")));
  assert.ok(internal.some((d) => d.startsWith("tools")));
  assert.ok(has(f, "No editor guide"));

  write(root, "docs/editor-guide.md", "# guide\n");
  assert.ok(!has(scan(root, { handoff: true }), "No editor guide"));
});

test("a missing lockfile and a dangerous package script are reported", () => {
  const root = cleanRepo();
  write(root, "package.json", JSON.stringify({ name: "x", scripts: { ship: "wrangler deploy" } }));
  const f = scan(root);
  assert.ok(has(f, "No lockfile"));
  assert.equal(sev(f, "Dangerous package script"), "HIGH");
});

test("a kit file edited inside the client repo is reported", () => {
  const root = cleanRepo();
  write(root, "CLAUDE.md", "# changed\n");
  write(root, "claude-cms.lock", JSON.stringify({ version: "1.0.0", files: { "CLAUDE.md": "0".repeat(64) } }));
  assert.ok(has(scan(root), "Kit file edited here"));
});

// Real sha512 integrity hashes whose base64 happens to contain a word-boundary "sk" followed by 20+
// token characters — the shape that produced four false BLOCKERs on every package-lock.json.
const INTEGRITY_LINES = [
  `      "integrity": "sha512-s1BJECnLAIKrYohhAiATm62MUnvGVjtSDDxBGi+RL8EGd+2LY1zx+skFBsg4htjaQxEUjKmIqwWHFCy+XfVzRw==",`,
  `      "integrity": "sha512-skO4DNuH24EWcnTELz6TmAC0xO2kjtIR4UfTzFX+2RVny1pzoSM2uP/xR6jtY68OFTAgFaOU716RUfI2BSSp+Q==",`,
  `      "integrity": "sha512-skNrjlrQmWVWdmkq6TOzkh6HY41gSgh8TIJIr3S0/WWoQW+olpsefkLuO3fGNFZrvjNc6jLvgoZuM1OOmLR0iA==",`,
];

test("sanityTokens ignores base64 digests and still finds a real token", () => {
  for (const line of INTEGRITY_LINES) {
    assert.deepEqual(sanityTokens(line, { lockfile: true }), [], "a lockfile integrity line holds no token");
    assert.deepEqual(sanityTokens(line), [], "and it is not a token outside a lockfile either");
  }
  const token = "sk" + "Ab3".repeat(12);
  assert.deepEqual(sanityTokens(`SANITY_WRITE_TOKEN="${token}"`), [token], "a token-shaped value is still found");
  assert.deepEqual(sanityTokens(`  const t = '${token}';`), [token]);
  assert.deepEqual(sanityTokens(`"integrity": "sha512-xx${token}"`, { lockfile: true }), [], "integrity lines are skipped in a lockfile");
});

test("a real lockfile yields no BLOCKER, a token-shaped value still does", () => {
  const root = cleanRepo();
  const lock = ["{", `  "name": "acme",`, `  "lockfileVersion": 3,`, `  "packages": {`, ...INTEGRITY_LINES, "  }", "}"].join("\n");
  write(root, "package-lock.json", lock);
  const clean = scan(root).filter((f) => f.severity === "BLOCKER");
  assert.deepEqual(clean, [], `a real integrity line is not a credential (got ${JSON.stringify(clean)})`);

  write(root, "src/sanity/seed.ts", `const token = "sk${"Ab3".repeat(12)}";\n`);
  const f = scan(root);
  assert.ok(has(f, "Sanity token in the repo"), "a token-shaped value is still a BLOCKER");
  assert.equal(f.filter((x) => x.check === "Sanity token in the repo").length, 1, "and exactly one");
});

// npm audit --json, trimmed to what judgeAudit reads: 11 highs arriving under sanity's tree.
const AUDIT = {
  metadata: { vulnerabilities: { high: 2, critical: 0 } },
  vulnerabilities: {
    "get-it": { severity: "high", via: [{ url: "https://github.com/advisories/GHSA-aaaa-bbbb-cccc", title: "x" }] },
    "lodash.template": { severity: "high", via: [{ url: "https://github.com/advisories/GHSA-dddd-eeee-ffff" }] },
    "something-moderate": { severity: "moderate", via: [{ url: "https://github.com/advisories/GHSA-9999-9999-9999" }] },
  },
};
// The same shape, but npm offers a patch for one of the two.
const AUDIT_PATCHABLE = {
  metadata: { vulnerabilities: { high: 2, critical: 0 } },
  vulnerabilities: {
    "get-it": { severity: "high", fixAvailable: { name: "get-it", version: "8.6.6", isSemVerMajor: false }, via: [{ url: "https://github.com/advisories/GHSA-aaaa-bbbb-cccc" }] },
    // `true` means "npm can fix it", possibly by a major bump — not a version we may take ourselves.
    "lodash.template": { severity: "high", fixAvailable: true, via: [{ url: "https://github.com/advisories/GHSA-dddd-eeee-ffff" }] },
  },
};
const future = "2027-06-01";
const past = "2020-01-01";
const accept = (root, entries) => write(root, "security-advisories.json", JSON.stringify({ accepted: entries }));

test("a high with a patch says patch it; one without says accept it", () => {
  const root = cleanRepo();
  const named = auditFindings(AUDIT_PATCHABLE);
  assert.equal(named.find((f) => f.package === "get-it").fix, "8.6.6", "an exact version is a patch we can take");
  assert.equal(named.find((f) => f.package === "lodash.template").fix, null, "fixAvailable: true may be a major bump — a person's call");
  assert.equal(auditFindings(AUDIT).every((f) => f.fix === null), true, "no fixAvailable at all means no patch");

  const patchable = judgeAudit(AUDIT_PATCHABLE, root).find((f) => f.check === "npm audit").detail;
  assert.match(patchable, /get-it \(high → 8\.6\.6\)/, "the version to override is in the finding");
  assert.match(patchable, /patch 1 with an exact-version overrides entry/);

  const nothingToPatch = judgeAudit(AUDIT, root).find((f) => f.check === "npm audit").detail;
  assert.match(nothingToPatch, /no patch inside the major — accept each/);
  assert.doesNotMatch(nothingToPatch, /overrides/, "do not suggest an override that does not exist");
});

test("an unfixable advisory can be accepted, with a reason and a review date", () => {
  const root = cleanRepo();
  const open = () => judgeAudit(AUDIT, root).filter((f) => f.check === "npm audit");

  assert.deepEqual(auditFindings(AUDIT).map((f) => f.package).sort(), ["get-it", "lodash.template"], "only high and critical");
  assert.equal(open().length, 1, "with no acceptances both highs are open");
  assert.match(open()[0].detail, /2 high\/critical/);

  // By package name, and by advisory id — both match.
  accept(root, [
    { package: "get-it", why: "peer of sanity; no visitor path", accepted_by: "Ken", review_by: future },
    { advisory: "GHSA-dddd-eeee-ffff", why: "build-time only", accepted_by: "Ken", review_by: future },
  ]);
  let f = judgeAudit(AUDIT, root);
  assert.deepEqual(f.filter((x) => x.check === "npm audit"), [], "every high is accounted for");
  assert.equal(f.find((x) => x.check === "Accepted advisory")?.severity, "WARN", "accepted ones are a WARN, not silence");
  assert.match(f.find((x) => x.check === "Accepted advisory").detail, /2 high\/critical accepted/);

  // A moderate is not counted either way.
  assert.ok(!JSON.stringify(f).includes("something-moderate"));
});

test("an acceptance that is vague or expired does not count", () => {
  const root = cleanRepo();
  const detailFor = (entries) => { accept(root, entries); return judgeAudit(AUDIT, root).filter((x) => x.check === "Accepted advisory"); };

  for (const [entry, why] of [
    [{ package: "get-it", accepted_by: "Ken", review_by: future }, "no reason given"],
    [{ package: "get-it", why: "peer dep", review_by: future }, "nobody accepted it"],
    [{ package: "get-it", why: "peer dep", accepted_by: "Ken" }, "no review date"],
    [{ package: "get-it", why: "peer dep", accepted_by: "Ken", review_by: past }, "the review date has passed"],
  ]) {
    const f = detailFor([entry]);
    assert.equal(f[0]?.severity, "HIGH", why);
    // ...and the advisory itself is still open.
    assert.ok(judgeAudit(AUDIT, root).some((x) => x.check === "npm audit"), `${why}: the high is still reported`);
  }
});

test("render counts by severity and always ends with a Next line", () => {
  const r = render([{ severity: "BLOCKER", check: "a", detail: "d" }, { severity: "HIGH", check: "b", detail: "d" }]);
  assert.deepEqual(r.counts, { BLOCKER: 1, HIGH: 1, WARN: 0 });
  assert.match(r.text.split("\n").at(-1), /^Next: /);
  assert.match(render([]).text.split("\n").at(-1), /clean/);
});
