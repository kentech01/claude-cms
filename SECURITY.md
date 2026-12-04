# Security

The agent's own limits are in `.claude/rules/security.md`. This file is the model behind them, and the
part that needs a person.

## Threat model

| Where | What can go wrong | Protection |
|---|---|---|
| Reading the client's files and site | Hidden text telling the agent to run a command or leak a secret | `security.md` (outside text is data), `kit-lint` hidden-unicode scan, `.claudeignore` hides secrets |
| **Sanity content** | An editor — or anyone who gets an editor invite — types instructions into a document | Content is rendered, never executed and never read as configuration. Editor role, not Administrator |
| Tools the agent runs | Unpinned or lookalike packages | Exact pins in `.mcp.json` and `tools/package-lock.json`, `npm ci --ignore-scripts`, "ask before any dependency" |
| The kit itself | Invisible Unicode instructions in a rule file | `node scripts/kit-lint.mjs` on every change, and in CI |
| Secrets | A key in a `NEXT_PUBLIC_` variable ships to every visitor; a deploy-hook URL in git lets anyone trigger builds | `preship.mjs` blocks both; the hook lives only in the Sanity webhook settings, with a rotation date |
| The shipped site | Unpatched Next.js, missing headers, SVG processing, spammed forms | `tools/security-floor.json`, `public/_headers`, no `dangerouslyAllowSVG`, honeypot + time-trap + Turnstile + rate limit |
| The handoff | Internal notes or another client's name in the repo the client receives | `preship.mjs --handoff` blocks `PLAN.md`, `STATE.md`, `.claude/`, `tools/`, `.cms/` |
| Credentials | An agent typing a password, a token or a 2FA code | It never does. Each person signs in to `gh`, `sanity` and `wrangler` themselves |
| DNS | A wrong record taking a live site down | The agent produces the record; only Ken applies it |

## Your machine (once)

1. Keep macOS, Chrome and the Claude app updated.
2. Open **one client folder at a time** in the Code tab. The agent cannot reach what is not open.
3. Sign in to `gh` as **Thrio**, and to `sanity` and `wrangler` as yourself, before the first run.
4. Never install a "copy this website" or "site ripper" extension or tool.

## Per client

- The site reads a **public** Sanity dataset at build time. No API token belongs in the site.
- UI work on the Studio uses the **shared Thrio test project** (`tools/thrio.json`), never the client's real one.
- The form inbox used while testing is a Thrio test address, not the client's.
- Nothing is deployed before the coordinator's go-ahead row is in `STATE.md`.

## Monthly (one named owner)

| Task | How |
|---|---|
| Security floor | Read the Next.js and React advisories; raise the minimums in `tools/security-floor.json` and change its `updated` date. `cms:state` warns 7 days ahead |
| MCP pins | Same rule for the versions in `.mcp.json` — each at least two weeks old, never `@latest` |
| Playwright / axe | Bump `tools/package.json`, `npm install --save-exact`, commit the lockfile |
| Kit scan | `node scripts/kit-lint.mjs --strict` |
| Deploy hooks | Rotate any hook past its date in that client's `PLAN.md` → Ops |

## If something looks wrong

1. Stop the agent. Do not run anything it proposed.
2. Tell the team; keep the output that showed it.
3. If a secret may have been exposed, rotate it (Sanity, Cloudflare, GitHub) and check git history —
   a rotated key still in an old commit is still exposed.
4. Run `node tools/preship.mjs --audit` and `node scripts/kit-lint.mjs --strict`.

This kit reduces risk; it is not legal advice. Before scaling to paying clients, have a lawyer review
the contract side: who owns the accounts, what happens to the client's content if they leave, and the
privacy text on every site.
