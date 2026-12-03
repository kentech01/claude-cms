# Changelog

## 1.1.0 — 2026-12-03

One command to start a client, and an intake that does not stop to ask.

**`cms.mjs new <slug>`**

- `node ~/thrio/claude-cms/scripts/cms.mjs new <slug>` replaces the six-command per-client setup: clone
  `Thrio/<slug>` into `~/thrio/cms/<slug>` (or `git pull --ff-only` if the folder is already there),
  `git switch -c cms` (switch to it if it exists), the kit through the existing `install()`,
  `npm ci --ignore-scripts` and `npx playwright install chromium` in `tools/`, one commit
  `New project from claude-cms <version>`. It prints the folder and the next step. **It never pushes.**
- A second argument puts the project somewhere else: `cms.mjs new <slug> ~/work/<slug>`.
- It stops before touching the disk when `gh` is missing or not signed in, when `Thrio/<slug>` does not
  exist, or when the target folder has files in it and is not a git repo. A folder that already has the
  kit is **synced** rather than failed, and a pull that cannot fast-forward is reported, not fatal.
- `install()` is reused, not reimplemented; the runner is injectable, so the five new tests never reach
  gh, git, npm or the network. README Quick start and `/start-implement` phase A now show the one
  command.

**Intake: defaults from evidence instead of questions**

Phase D asked ten questions and several `PLAN.md` rows were `[REQUIRED]`, so a run could stall on facts
that were either already in the repo or not needed until `/publish`.

- **Read from the landing repo, never asked:** client name, what the business is, the primary CTA label,
  the languages and the main one. `public/` **is** the photo source.
- **Default sitemap, written without asking:** Home · About · Services · Gallery · Contact · Privacy ·
  404 — seven rows, each `live`.
- **Live domain is a `/publish` fact**, not an intake one: build with the existing Vercel host as
  `metadataBase` and record the domain as deferred, which `.claude/rules/seo.md` already allowed. The
  `/publish` gate still refuses without it — `tools/state.mjs` now treats `at /publish` as a
  later-stage placeholder, the way it already treated `after /publish`.
- **The build-time Studio invite goes to the Thrio operator** running the project. The client's editors
  are invited at the `/publish` handoff, so no run waits for a client email address.
- **No inbox → no form.** This **replaces** the old rule that a form without an inbox was built with
  its inputs disabled: a disabled form reads as a broken site and lets the client think messages are
  arriving. With no existing email address there is no form, no `/api/*` route and no Worker. Changed in
  all seven places it was stated: `cms-intake`, `cms-pages`, `/start-implement`, `/publish`,
  `publish-cloudflare`, `docs/RULES.md` (C3) and `templates/PLAN.md`.
- Phase D is down to five questions, all with defaults, none of which can block: extra pages, a
  collection, an age gate, the Sanity organisation, whether new copy is coming.
- `docs/RULES.md` gains C9–C12 for the four new defaults.

Unchanged: never invent a client fact, `[[PENDING]]` for anything missing, no DNS changes, no pushing,
no emailing the client, and the `/publish` gate itself.

**Still `[REQUIRED]` at intake:** the `siteSettings` key fields (the content model is confirmed before
any schema code — rule D5) and "Account owner after launch".

**Upgrading a project:** `node scripts/cms.mjs sync <project>`. `templates/PLAN.md` changed, so the new
template lands in `.kit-updates/` with the row-by-row diff to merge by hand — your `PLAN.md` is not
touched. 58 tests.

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
