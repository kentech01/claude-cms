import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { scan, render, looksSecret, sourceFiles } from "../preship.mjs";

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

test("render counts by severity and always ends with a Next line", () => {
  const r = render([{ severity: "BLOCKER", check: "a", detail: "d" }, { severity: "HIGH", check: "b", detail: "d" }]);
  assert.deepEqual(r.counts, { BLOCKER: 1, HIGH: 1, WARN: 0 });
  assert.match(r.text.split("\n").at(-1), /^Next: /);
  assert.match(render([]).text.split("\n").at(-1), /clean/);
});
