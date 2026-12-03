# Changelog

## 1.0.0 — 2026-12-03

First release. Rebuilt from `web-brain` 3.3.0, keeping the CMS layer and the parts that made it work,
and dropping everything the CMS job does not need.

**Kept from web-brain**

- The CMS layer (`layer-cms.mdc` → `.claude/rules/content-model.md`): standalone Studio, one block per
  band archetype, `CONTENT_SOURCE=mock` fixtures, publish → deploy hook → rebuild, the editor guide.
- Cloudflare publishing (`deploy-cloudflare` → `publish-cloudflare`): Workers static assets, variables
  and secrets, preview-first, smoke test, Lighthouse, handoff.
- The kit/project split with a lock file (`brain.mjs` → `scripts/cms.mjs install|sync|check`), and the
  rule that a changed template is delivered to `.kit-updates/` instead of overwriting a project's file.
- The state machine (`check-project.mjs` → `tools/state.mjs`): it decides the stage and refuses a later
  one. `/publish` now also requires a clean `/test` row for the current commit.
- The proven check libraries (`guard`, `browser`, `paths`, `sitecheck`, `serve`, `versions`,
  `sanitize`, `net`) behind a CMS-shaped `check-site`, `a11y` and a new `preship`.
- The response contract, the never-invent discipline (`[[PENDING]]`, `PendingText`, `ImageSlot`), the
  security model, the `/fix` protocol, and the reading-budget lint.

**Dropped**

- The whole reference-clone engine: `capture.mjs`, `overlay`, `measure-diff`, `band-check`,
  `clone-fidelity`, lessons L1–L13, `references/industries/` and the used-reference log. The design
  comes from the landing page `/new-project` already built.
- Nine of the twelve commands and their approval checkpoints: `/kickoff`, `/refs`, `/design`,
  `/scaffold`, `/build`, `/qa`, `/launch`, `/next`, `/overnight`, `/deploy`.
- The four-layer system and the shop layer (`stack`'s layer table, `layer-shop`, ecommerce-brain).
- Cursor plumbing: `.cursor/`, `.mdc` frontmatter, `AGENTS.md`, the Cursor allow-list documentation.
- `cutout.mjs`, `fetch-asset.mjs`, `card-to-md.mjs`, `copy-check.mjs`, `handoff-export.mjs`.
- The M1–M18 mistake registry; the four that still apply are folded into `/fix` and the test gate.

**New**

- Three working commands, `/start-implement` → `/test` → `/publish`, plus `/status` and `/fix`.
- `/start-implement` adopts the client's existing `Thrio/<slug>` repo on a `cms` branch, so the Vercel
  demo on `main` stays live while the full site is built (`docs/MIGRATION.md`).
- The countdown strip is removed in phase C — it is a demo offer device, not part of a paid site.
- One plain command per call, enforced: every multi-step job is a `package.json` script that
  `cms install` adds without touching the project's own scripts.
- `tools/preship.mjs`: secret-shaped `NEXT_PUBLIC_` variables, values in `.env.example`, deploy-hook
  URLs and Sanity tokens in the repo, `dangerouslyAllowSVG`, missing security headers, stand-ins,
  `[[PENDING]]`, lockfile, dangerous scripts, edited kit files, and a `--handoff` mode.
- `scripts/kit-lint.mjs`: every command and skill resolves, the always-on file stays under 200 lines,
  each command's reading stays under 8k tokens at once, no invisible Unicode in a kit file, skill
  frontmatter complete, and the deny list still holds the rules that cannot be lost.
- `scripts/release-zip.mjs`: the Drive install copy is built from a **tagged** commit, so a zip on
  Drive can no longer silently drift from the repo.
- 41 tests across `scripts/` and `tools/test/`.
