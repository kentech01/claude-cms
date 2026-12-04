# Changelog

## 1.5.0 — 2026-12-04

A **second kit**, for building a website from scratch. Until now every run continued an approved
landing page, which is what decided the design; this flow has no landing page, so it decides the design
itself, gets that approved, and then builds a multi-page site through the same CMS pipeline.

Not a fork. `new-site/` holds only the files that differ — the entrypoint, two commands, three rules
and one template. `tools/`, the settings and the four commands that never differ are inherited from the
root, one copy in git, so a tool fix still lands in both kits at once.

**The new kit — `new-site/`**

- **`new-site/CLAUDE.md`** — the same shape as the existing entrypoint, with **four** binding files
  instead of three: `DESIGN.md` joins `PLAN.md`, `STATE.md` and the editor guide. Hard rule 8 is
  replaced: where the landing flow keeps the demo alive on `main`, this one says **design approval
  locks the tokens** — after Phase 1 there is no re-theming and no new token without approval. Rules
  1–7 carry over word for word.
- **`/start-site <slug>`** — two phases, one stop. Phase 0 gathers the client's facts from public
  sources (Google Business Profile, Facebook/Instagram, any old site), writes each into `PLAN.md`
  **with its source**, and only then asks one round for what it could not find, every question with a
  default. Anything still missing is `[[PENDING]]`, `PendingText` or an empty `ImageSlot` — never
  lorem, never an invented fact. It proposes **one** direction (Clean / Warm / Bold) and makes it the
  client's from three inputs: the logo, two reference sites for rhythm and density only, and the
  client's photos. **No hex is locked until the logo lands.** Phase 1 writes `DESIGN.md`, the token
  file, 5–6 bands and the homepage, then **stops** at 1440 / 768 / 390 and waits.
- **No Vercel demo in this flow.** The `DESIGN.md` approval replaces the client's sign-off on a landing
  page, so the build goes straight to `cms` — one deploy fewer to keep alive.
- **`new-site/.claude/rules/design-system.md`** — what an approved landing page used to supply, as a
  **grammar, not a catalogue**: the invariants (gutter, spacing scale, nine type roles, nine colour
  roles, radius family, one easing, durations, floors), the free variables, a twelve-row form heuristic
  that derives form from content, the section brief required before any code, and the iron rule — *a
  new section may invent composition, never tokens.* Budget: at most 3 new section types per page, the
  sticky chapter once per site, every built section registered in `DESIGN.md`.
- **`new-site/.claude/rules/multi-page.md`** — the band library (including the four a one-page site
  never needed: page header, listing grid, detail body, related items), pages as combinations of bands
  written into `DESIGN.md` before any page is built, the split between the homepage opening
  (`85–100svh`) and an inner-page header (`380–480px`), `aria-current="page"` separate from the in-page
  section state, `scroll-padding-top` on **every** page, per-type schema.org, and which page types the
  editor may reorder — free builder on the homepage and campaign pages only.
- **`new-site/.claude/commands/start-implement.md`** — the landing flow's command with one
  substitution: it reads `DESIGN.md` where that flow read the landing page. It refuses to start without
  the approval row.
- **`new-site/docs/design-flow.md`** — the component-by-component design brief the rules take their
  starting values from, on a 1440 × 900 canvas. It is installed into the client repo, so the rules can
  reference it by path.
- **`new-site/templates/DESIGN.md`** — seeded as `DESIGN.md`: direction, the nine colour and nine type
  roles, the invariants, the section registry, the page recipes, the new-token proposal table and
  Decisions.

**`tools/system-lint.mjs` — new, shared by both kits**

A conformance check that answers *does this obey the design system?*, next to `check-site`, which
answers *does it work?*

| Finding | Severity |
|---|---|
| hex value outside the token file | BLOCKER |
| literal `font-size` not bound to a type role | BLOCKER |
| second easing function | BLOCKER |
| spacing value off the scale | HIGH |
| radius outside the family | HIGH |

`preship`'s house style: a short summary ending with the next step, `--json` for machines, BLOCKER →
exit 1 so it works as a gate, and the findings written to `.cms/checks/system-lint.json`. The **token
file** — the stylesheet holding Tailwind's `@theme` — is the one place those values may be literals;
everything else reaches them through a token. **A repo with no token file yet is skipped with a WARN
and exit 0**, which is what makes the tool safe in the landing flow, where tokens arrive with the
approved page. Anchors, ids, comments and anything inside `clamp()` / `min()` / `max()` / `calc()` are
not findings. Tested in `tools/test/system-lint.test.mjs`.

It is **step 8 of `/test`**, in the one shared `test.md` both kits use rather than a second copy — so a
from-scratch run is gated on it and a landing-page run is not disturbed, because the skip makes the
step a no-op wherever there is no token file. `.claude/settings.json` allows it by name, since a run
that stops for approval in the middle of `/test` is a run nobody is there to finish. Steps 9 to 12
shifted by one; `/test` already read `--pages <all routes>`, so nothing was needed for that half.

**`scripts/cms.mjs` — flows, and a verb for the new one**

- **`FLOWS`** makes a kit a layer rather than a copy. `flowFiles()` resolves what a project gets: the
  flow's own files win, everything else is inherited from the root. `flowSeeded()` does the same for
  templates, so the new flow adds `DESIGN.md` and still seeds `PLAN.md`, `STATE.md`, `.env.example` and
  the editor guide.
- **Symlinks were the obvious way to share the four unchanged commands, and they do not work.**
  `walk()` in `cms.mjs`, `kitFiles()` in `kit-lint.mjs` and `sourceFiles()` in `preship.mjs` all skip a
  symlink deliberately — a planted link is a way out of the repo. A symlinked
  `new-site/.claude/commands/test.md` would have been invisible to `install`, `sync` and the lint, so
  the new kit would have shipped **without `/test`** and nobody would have found out until a run needed
  it. Copy-on-resolve instead: no symlink on disk, one copy in git.
- **The lock records the flow**, so `sync` and `check` follow the project's own kit without being told.
  A lock written before flows existed reads as the landing flow — the only one that could have written
  it.
- **`cms new-site <slug> [dir]`** — a client from scratch: create the private repo `Thrio/<slug>`, make
  the folder, `git init -b main`, add the remote, install the new-site kit, install `tools/` and the
  Chromium build, one commit on `main`, then `git switch -c cms`. **It never pushes.** Every
  precondition runs before anything is created, local or remote — `gh` signed in, the repo **not**
  already there, the folder empty and not a git repo — because a half-made project with a real GitHub
  repo beside it is the one state nobody can clean up without asking what happened. A separate verb
  rather than a flag on `new`: the preconditions are opposites, and two functions keep both sets of
  guards readable and lintable.

**`scripts/kit-lint.mjs` — both kits**

`KITS` mirrors `FLOWS`, and the per-command checks run once per kit against that kit's own entrypoint:
command resolution (own and inherited), rule and skill references, the always-on line budget, and the
reading budget. The repo-wide checks — hidden Unicode, skill frontmatter, the deny list, hardcoded
`src/` paths, chained commands in the docs — now cover `new-site/` too. `SANITY_ORG_FILES` gains
`new-site/.claude/rules/stack.md`: a from-scratch run reads its own stack rule, so the organisation id
has to be recorded there or a project could be created outside `okvwvvxjr` (B7b). `--load` labels each
kit's commands, and all eleven stay inside the 8000-token budget.

**Also**

- `new-site/.claude/rules/stack.md` carries the organisation rule in full: projects are created under
  `okvwvvxjr` through the CLI or sanity.io/manage **by a person**, never through the Sanity MCP
  `create_project` — it returns a read **and** a write token in its reply, so both land in the session
  transcript the moment it runs, and the site never needs a write token at all.
- `templates/env.example` needed no change: `SANITY_ORGANIZATION_ID=okvwvvxjr` has been there since
  1.4.0, with the same reason written beside it.
- `README.md` leads with the two flows, documents the `new-site` quick start, and gains a repo-layout
  section saying what `new-site/` holds and what it inherits.

## 1.4.0 — 2026-12-04

Three more things from the Villa Bora run, on top of 1.3.0: the CMS belongs in the repo that already
serves the landing page, a new page needs its own sections as well as its own words, and a client's
Sanity project belongs in one organisation. Written against 1.3.0 — where it met a rule 1.3.0 had just
added, the two were reconciled rather than one overwriting the other.

**The CMS goes in the existing landing repo (rule A8)**

Every client already has the repo with the live landing page. `cms new <slug> <dir>` pointed at that
clone is now **the documented path**, and the README leads with it; cloning `Thrio/<slug>` into
`~/thrio/cms/<slug>` is what happens only when the repo is not on the machine yet.

- **Adopt mode consults GitHub not at all.** The folder is already here and its remote is whatever the
  clone says, so `gh --version`, `gh auth status` and `gh repo view Thrio/<slug>` are skipped. They were
  the reason a repo whose GitHub name is not the slug could not be adopted — and they reached the
  network for nothing. The remote is read with `git remote get-url origin`, and **the slug may differ
  from the repo name**: the slug names the project, the remote names the repo, and `new` prints both
  when they differ (`remoteRepo()` parses `git@`, `https://` and `ssh://` forms).
- **A dirty working tree stops the run before anything is touched.** The command ends in `git add -A`
  and one commit, so an uncommitted edit left in the landing repo would have been swept into the kit's
  own commit, on the branch the client's site is built from. It now refuses, names the first files and
  says to commit or stash. Nothing is installed, seeded, switched or committed first.
- The clone path keeps its `gh` prechecks, and `new` still never pushes.

**Rule A7 is now enforced, not just stated**

1.2.0 decided to accept both repo layouts rather than move files in phase A. But the skills still
*said* `src/sanity/queries.ts`, and in a repo with `app/` at the root that instruction builds a
**second code root** — two routers, and the build takes the wrong one.

- Kit paths that mean the code root are now written **`<code>/`**, defined once in
  `code-conventions.md` and named in `CLAUDE.md`: `src/` only in a repo that already has `src/app/`,
  nothing at all in a repo with `app/` at the root. Every skill, command and rule was rewritten to it.
- `kit-lint` fails on a hardcoded `src/` path in any `.claude/**.md` or `CLAUDE.md` instruction
  (`hardcodedSrc()`, tested). A paragraph that explains both layouts is spared, as is a real literal —
  `src/worker.ts` is where wrangler's `main` points whichever layout the repo uses.
- `codeRoots()` now includes a stray `src/` in a root-layout repo, so the `[[PENDING]]` sweep at the
  publish gate sees the form Worker. It did not, which is how a stand-in could have shipped inside it.

**Pushing the `cms` branch: proposed, not changed**

The default is unchanged — **the agent never pushes** (E7). `templates/PLAN.md` gains a **Proposed rule
changes** table whose first row is the case for making the `cms` branch pushable *by a person*: A3 says
to move between machines through GitHub, which needs the branch to exist there, and a `cms` branch that
lives on one laptop is a day's work with no backup. It is recorded as **not approved**.

**Every page gets its own sections (rules D2, D2c)**

1.2.0 made a new archetype *allowed*. It was still optional, so pages kept coming out as the landing
page's bands reordered — which is the one thing a client notices.

- **D2: every page carries at least one archetype that is new to it.** A page built only from landing
  archetypes is not acceptable. Reuse still does most of the work.
- **D2c: reuse is capped at 3 pages besides the landing** per archetype. Phase D fills a new
  `PLAN.md` → **Archetype use** table — each archetype with the pages that use it and how many are not
  the landing — so the count is visible in the plan. `tools/state.mjs` gains `archetypeUse()`, which
  reads the same count off the Sitemap's `reuse`/`new` marks and **holds the model stage** on a breach
  or on a page with nothing of its own. A `new` archetype is never capped: it was designed for the page
  it is on. A section with **no mark** is a `cms:state` **WARN**, never a stage message — a plan written
  before these marks existed (Villa Bora's has twelve) would otherwise be dragged back to the model
  stage by a `sync`, hiding the real stage.

**Page copy, split by slot (rules C9c, C13 — reconciled with 1.3.0's C9a)**

1.3.0 had just ruled that a new page's intro copy is lifted from the approved landing copy word for
word (C9a), because those words are approved and reusing one invents nothing. This version wanted the
opposite for headings. Both are right about different slots, so the new rule file
`.claude/rules/page-copy.md` splits them and says so:

- **C9c — headings, subheadings and section descriptions are written new**, for that page's job (About
  the company's story, Services each service, Contact how to reach them), in the landing page's
  language and voice, inside the same copy budgets and Sanity validation. Never lifted: a page wearing
  the landing page's headings is the copy half of wearing its sections.
- **C9a stands unchanged** for an intro or lead: an approved landing sentence, word for word, never
  paraphrased, logged in Decisions.
- **C13 — a company fact comes from the landing copy or the single intake message and nowhere else.**
  Never an invented price, discount, guarantee, certification, award, rating, team name, client name,
  year founded, headcount or years of experience. Missing → `[[PENDING: what is needed]]` plus a row in
  `PLAN.md` → Content checklist. A plausible invention is worse than a visible gap: it reads right, so
  it is approved without anyone checking, and then it is live in the client's name.
- The two pull in opposite directions on purpose, and a slot is governed by one of them, never both.
- The landing page itself is never redesigned **or rewritten** (D1).

**`cms-pages` is two skills now**

`/start-implement` was reading ~7.9k of its 8k budget before any of this, and its own rule said what to
do: something had to come out.

- **`cms-pages`** keeps phase F — wiring the existing bands to Sanity. **`cms-new-pages`** is phase G —
  building the new pages, with D2, D2c, C9a, C9c and C13. They were already "Part 1" and "Part 2" of
  one file, run in different phases, and the budget counts only the largest skill a command names, which
  is exactly why they should not be one file. Seven skills now.
- `/start-implement` no longer reads `content-model.md` always: it is a phase E/F rule, and
  `sanity-studio`, `cms-pages` and `cms-new-pages` each name it themselves. Phases B and D stopped
  repeating `cms-intake` word for word.
- Result: **~7.4k of 8k** with all of the above in.

**The Sanity organisation has an id (rule B7b)**

1.3.0 made "the **Thrio** organisation" an intake default and put the shared test project in
`tools/thrio.json` (B15). It never said *which* organisation, so nothing stopped a project being
created outside it. It is **`okvwvvxjr`** (<https://www.sanity.io/organizations/okvwvvxjr>).

- Recorded as `sanity_org_id` in `tools/thrio.json`, as `SANITY_ORGANIZATION_ID` in
  `templates/env.example` — not a secret, not read by the site — plus `sanity-studio` § 1,
  `mcp.md` § 2a, `security.md` and `PLAN.md` → Ops. **`kit-lint` fails if any of them loses it.**
- Creation is `sanity init --organization okvwvvxjr`, or sanity.io/manage → New project, **run by the
  operator** signed in as themselves (B7). `sanity organizations list` confirms the id first.
- **Never the Sanity MCP `create_project`** (B7a, unchanged): it returns a read *and* a write token in
  its reply, so both are in the session transcript the moment it runs — and it takes no organisation at
  all, which is a second reason.
- The shared test project is created the same way in the same organisation, so the editor path in
  `/test` runs against a project inside the org like every client's. `cms-test` now names what is
  missing when it is not set up: the test project id in `tools/thrio.json`, or the project itself.

**Also**

- Two files still called it "the free test project" after 1.3.0's B15 made it one shared Thrio project:
  `content-model.md` and `SECURITY.md` now name it and point at `tools/thrio.json`.
- With intake no longer asking anything (D2b), "the single intake message" was a thing that no longer
  happens. C13's second source is what the user actually supplied: a client brief in the repo, or their
  own message. Nothing arrives by asking — a fact is either already there or it is `[[PENDING]]`.

**Upgrading a project:** `node scripts/cms.mjs sync <project>`. `templates/PLAN.md` changed — new
**Archetype use** and **Proposed rule changes** sections, a Sanity organisation row in Ops, a Content
checklist row for ungiven facts — and `templates/env.example` changed, so both land in `.kit-updates/`
for you to merge by hand; your own files are not touched. `.claude/skills/cms-pages/` shrank and
`.claude/skills/cms-new-pages/` is new, both delivered by `sync`. 90 tests. Checked against two real
repos: a landing repo with `app/`, `components/` and `lib/` at the root plus a `src/worker.ts`, and
Villa Bora's own `PLAN.md`.

## 1.3.0 — 2026-12-04

Same Villa Bora run, second round of feedback: the kit asked nine questions whose answer was always the
default, and each one ended a run that could have finished. They are now written defaults, each with a
guard test so it cannot drift back into a question.

**Nine questions the run no longer asks (rules D2b, C9a, C9b, E2b, B14, B15)**

The Villa Bora run stopped nine times for an answer that was always the same. Each one is now a written
default, and a guard test keeps it from drifting back into a question:

- **Intake decides, it does not ask** (`cms-intake` step 4, phase D). Six defaults go into `PLAN.md`
  marked `default` and the run continues: the seven-page sitemap · the sections per page · **no**
  collection · **no** age gate · the **Thrio** organisation · **build with the copy that exists**.
  Phase D's `Needs you:` is `nothing`. Only a client brief **in the repo** changes a default — a hunch
  never does, and the user can correct any of it later, which before content exists costs nothing. The
  intake row in `STATE.md` reads `defaults (not asked)`; a *publish* go-ahead is still the user's own
  words.
- **A new page's intro copy comes from the landing page, word for word** (`cms-pages` step 3). Those
  sentences are already approved, so reusing one invents nothing — but never paraphrased, never two
  halves stitched into a claim they never made, never one whose facts do not hold on that page. Each
  reuse is logged in `PLAN.md` → Decisions and in the client message, to confirm later; a slot no
  landing sentence fits stays `PendingText`.
- **The client message is always a file, never sent**: `docs/client-message.md`, written and committed
  at phase H of every run — what was built, every `[[PENDING]]`, every empty `ImageSlot`, every reused
  sentence, every default taken. A person sends it (`CLAUDE.md` rule 6). No "shall I draft it?".
- **`/test` fixes what it finds** (`test.md`, `cms-test`). Every BLOCKER and HIGH that needs no client
  input is fixed in the same run, the step re-run, and the run reported as it ended — three rounds at
  most. Only a finding needing a **client fact or file** (a `[[PENDING]]`, not a question) or whose fix
  would change the approved design reaches `Needs you:`.
- **Audit highs are patched, not discussed** (`stack.md`, `preship`). `fixAvailable` with a version →
  an exact-version `overrides` entry, `npm install`, `npm run verify`; `preship --audit` now names that
  version in the finding (`get-it (high → 8.6.6) — patch 1 with an exact-version overrides entry`).
  Only what has no patch inside the major is accepted in `security-advisories.json`, with the kit's
  default approver and a 90-day `review_by` — so the 11 `sanity` peer-dependency highs still get
  accepted in writing, without asking who approves and until when. A fix needing a major bump of
  `next` or `sanity` stays a person's decision.
- **One shared Thrio test Sanity project**, its ID in the kit at `tools/thrio.json` — never a client's
  real project, never one per run, never created through MCP. `sanity-studio` reads the ID from there
  instead of asking for it; an empty ID means the editor path is reported as not runnable. **Ken fills
  it once**, with `sanity projects create "Thrio CMS test"` or sanity.io/manage, and commits the ID (it
  is not a secret — a token would be, and none goes in that file).

**Also**

- `preship --audit` names the version to override in an audit finding
  (`get-it (high → 8.6.6) — patch 1 with an exact-version overrides entry`), and says "no patch inside
  the major — accept each" when npm offers none. `fixAvailable: true` counts as no patch: it can mean a
  major bump, which is a person's decision.
- Four new guard tests in `scripts/kit-lint.test.mjs`: intake's step 4 has a default for each of the
  six and no numbered question survives it; the "fix these now?" question is gone from `/test` and
  `cms-test`; phase H names `docs/client-message.md` and says never to send it; `tools/thrio.json`
  parses, has an id field and a dataset, explains how to fill it, and holds no token.
- `/start-implement` reads ~7971 of its 8000-token budget, and this round paid for itself:
  `stack.md`'s two script tables became a line pointing at `package.json` (the scripts are installed
  there, so the table was a copy), and the six defaults live in `cms-intake` rather than being repeated
  in the command. There is no room left — a further rule belongs in a file the command does not name
  (`code-conventions.md`, `seo.md`, `mcp.md`, `docs/RULES.md`), or something has to come out.

**Upgrading a project:** `node scripts/cms.mjs sync <project>`. `templates/PLAN.md` and
`templates/STATE.md` changed again — PLAN's Sitemap and New section archetypes now say the defaults are
not asked, its Decisions table carries example rows for them, and STATE's intake approval reads
`defaults (not asked)` — so both land in `.kit-updates/`. `tools/thrio.json` is a new kit file and
syncs in; **fill its test-project ID once, in the kit**, never in a project. 75 tests.

## 1.2.0 — 2026-12-03

The first run on a real client (Villa Bora, kit 1.1.0) fed back three things: the `/publish` gate was
noise, every new page came out as the landing page's bands reordered, and `check-site` reported about
105 HIGH findings of which most were false.

**The `/publish` gate actually gates now**

Two bugs cancelled into "the gate does nothing", so the one check a hurried person cannot talk past was
not checking anything.

- `tools/state.mjs` matched the `/test` Result cell with `/clean/i.test(...)`, and `"not clean"`
  contains `"clean"` — so a failed run opened the gate. The cell must now **equal** `clean` once
  markdown emphasis and whitespace are stripped (`isClean`): `clean`, ` Clean `, `**clean**` pass;
  `not clean`, `unclean`, `clean after 2 fixes` do not.
- `tools/preship.mjs` scanned `package-lock.json` for `\bsk[A-Za-z0-9]{20,}\b`, and base64 `integrity`
  hashes contain `+` and `/`, which make a word boundary in front of a chance "sk". Four BLOCKERs on
  every lockfile meant **no run could ever be recorded clean**. `sanityTokens()` now skips lockfile
  `integrity` lines and rejects any match sitting inside a base64 run (no `A-Za-z0-9 + / =` either
  side). Both rules are needed: a `sha512-sk…` hash has a word boundary in front of it and is only
  given away by the trailing `+` or `/`. A token-shaped value is still a BLOCKER.

**New pages get their own sections (rules D1, D2, D2a)**

Phase G composed every page from the landing page's band inventory, so About, Services, Gallery and
Contact came out as the same sections reordered — the one thing a client notices. Reuse is still the
default and still most of every page; what is new is that a page may now have what it actually needs.

- **Still locked:** tokens (colour, type, spacing, radius, motion), the fonts, the icon set, the shared
  reveal/motion grammar — and the landing page itself is never redesigned.
- **Now allowed:** a **new section archetype** per page — service detail list, step/process row,
  pricing table, FAQ accordion, team grid, hours/location block — built only from the locked tokens and
  the existing UI primitives, so it still reads as the same site. Each becomes **its own Sanity block**
  with the same preview and copy-budget validation as the existing ones, and its own `data-band`.
- **Planned in phase D:** `cms-intake` proposes the sections each page needs, marking each `reuse` or
  `new`, and lists every new archetype in a separate **`PLAN.md` → New section archetypes** table, so
  the single intake message approves them. Phase G still **never** builds a section that is not in the
  approved plan — `cms-pages` → Never is explicit about reused and new alike.

**`check-site` noise: about 105 HIGH, most of them false**

The real findings were buried, and no run could be called clean. Each of these was a whole class:

- **Spacing from a declared token is on the scale**, whatever px it resolves to. A
  `clamp(1rem, 4.3vw, 3rem)` gutter resolves to 16.813px at 391px — a multiple of nothing. The
  collector now resolves every spacing token to real px by measuring it (an unregistered custom
  property reads back as its own text, so a probe element is the only way) and records which properties
  take their value from a `var()` / `clamp()` declaration. Judged **per property**: a hand-written
  `padding-bottom: 37px` on a section whose gutter is a token is still reported.
- **Content inside a closed `<details>`** is not on screen and is no longer measured (its `<summary>`
  still is).
- **Focus-only hidden links** — a skip link, `.sr-only` text — are no longer measured as layout. `width:1px`
  does not apply to an inline `<a>`, so they were reporting real-looking rects.
- **Elements pinned to the viewport** (`fixed` / `sticky`) are measured in different coordinates from
  everything else, which invented overlaps and uneven gaps; geometry checks leave them out. Overflow
  and tap targets still include them, because a fixed header can really overflow and its buttons are
  real targets. New `--hide-fixed` keeps a sticky header out of the full-page capture — after every
  check has run against the real page.

**A fade-in is no longer a contrast failure**

`tools/a11y.mjs` ran axe the moment `load` fired, mid-reveal, so a heading at opacity 0.3 came back as
a colour-contrast violation. It now emulates **reduced motion** (which the shared reveal wrapper is
required to honour by doing nothing) **and** waits for animations to settle, capped so an infinite
animation cannot hang it. Both were needed: verified in a browser, reduced motion alone leaves a
one-off animation that ignores the media query still at opacity 0.

**The Studio is runnable, and so is the editor path**

- `npm --prefix studio exec sanity -- …` resolved the binary but ran it from the repo root, so the CLI
  could not see `studio/sanity.config.ts` and stopped with `ProjectRootNotFoundError`. The Studio now
  **defines its own scripts** (`STUDIO_SCRIPTS`) and the kit calls `npm --prefix studio run <name>`.
  `typegen` runs `sanity schema extract --enforce-required-fields --force` **first**, because
  `typegen generate` reads `schema.json`. `cms:state` reports a Studio that is missing them.
- **There was no legal way to point the local Studio at the test project**: settings deny reading
  `.env*`, and only a script may carry a `VAR=value` prefix. Both targets now live in
  `studio/sanity.config.ts` as committed, **non-secret** ids — the site already ships the project id as
  `NEXT_PUBLIC_SANITY_PROJECT_ID` — selected by `SANITY_STUDIO_TARGET` inside a script:
  `preview` (test project at `localhost:3333`), `build:test`, `seed:test`. `studio/scripts/seed.ts`
  takes `--target=test` or `--project=<id>`. Tokens are still never committed and never a flag.
- New `tools/serve-out.mjs` + `npm run serve:out` serves `out/` at `http://127.0.0.1:4321/` until
  Ctrl-C, for a person to click through. `/test` now **says which machine `localhost` is** — the one
  that ran the command, not a link anyone can be sent; the shareable preview comes from `/publish`.

**A `/test` run can be clean with explained HIGH items (rule E2a)**

A run is `clean` when **BLOCKER is 0 and every HIGH is either fixed or explained**. Explaining one means
the finding and the reason in `PLAN.md` → Decisions, counted in the new **Explained HIGH** column of
`STATE.md` → Test runs — not waving it through. The Result cell holds the exact word `clean` or
`not clean`, because the gate matches it exactly.

**Both repo layouts, never a move (rule A7)**

The skills expected `src/app` and `src/content/*.ts`; the landing repos have `app/`, `components/` and
`lib/` at the root, with the copy in `lib/`. The kit now **accepts both** rather than moving files in
phase A — a move rewrites every import in a repo the client has already approved, on the branch whose
`main` is still serving the demo, before a single check has run, and it would leave a phase F
regression with two possible causes instead of one. `tools/lib/paths.mjs` gains `layout()`, `hasCode()`
and `codeRoots()`; `state.mjs` and `preship.mjs` use them and name missing files in the repo's own
layout.

**Dependencies, advisories, and one MCP call that leaks tokens**

- `stack.md` → Always OK gains **`eslint`, `eslint-config-next`** (what `npm run lint` runs) and
  **`zod`** (what the form rules require). The kit must not stop a run to ask for its own requirements.
- **An advisory nobody can fix is accepted in writing** (rule B3a): 11 highs arrive as a peer
  dependency of `sanity`, with no version of the site's own tree that moves them, so every audit stayed
  HIGH for ever — and a standing HIGH nobody can act on teaches people to ignore the list.
  `security-advisories.json` takes an entry with what it covers, `why`, `accepted_by` and a
  **`review_by`** date; `preship --audit` then counts it as an accepted WARN. An entry with no review
  date, or one in the past, counts as unaccepted and the HIGH comes back. The same decision also goes
  in `PLAN.md` → Decisions.
- **Never create a Sanity project through MCP** (rules B7a, `mcp.md` 2a, `security.md`).
  `create_project` returns a read **and** a write token in its reply, so both are written into the
  session transcript the moment it is called — exposed by being read, before anyone decides whether to
  store them, and a write token the site never needs. Use the `sanity` CLI or sanity.io/manage, as a
  person. If a project was already created that way, both tokens are exposed: rotate them in
  sanity.io/manage → API → Tokens and note it in Decisions. The rest of the Sanity MCP server is
  unaffected.

**Four page rules that only ever got applied to the landing page (rule E4a)**

All four shipped on the Villa Bora run, and no tool can see any of them — they are checked by hand on
every page, and written into `code-conventions.md` → Page openings, `cms-pages` and `cms-test`:

- a page with **no hero still has a first screen**: its first section renders **visible** in the static
  HTML, never `opacity: 0` faded in on mount. Reveals arm from the second section down.
- a **horizontal rail** (gallery, card row) scrolls with the keyboard alone, not by swipe only.
- a control's **accessible name contains its visible text** — "Menu" in the Menu button's name, not
  `aria-label="Open navigation"` over it (WCAG 2.5.3).
- a **snapped rail** has `scroll-padding-inline: var(--gutter)`, so the first card is not flush to the
  viewport edge.

**Also**

- `kit-lint` no longer warns about a chained command on a `"name": "a && b"` JSON script line — a chain
  inside a package script is the kit's own rule, not a breach of it.
- `serveStatic()` takes a `port`, and reports a port already in use instead of hanging.
- `/start-implement` reads ~7.9k of its 8k budget. There is little room left: a further rule belongs in
  a file the command does not name (`code-conventions.md`, `seo.md`, `mcp.md`, `docs/RULES.md`) or
  something existing has to come out.

**Upgrading a project:** `node scripts/cms.mjs sync <project>`. `templates/PLAN.md` and
`templates/STATE.md` both changed — the new PLAN gains **New section archetypes** and a `reuse`/`new`
column in the Sitemap, the new STATE gains **Explained HIGH** — so both land in `.kit-updates/` for you
to merge by hand; your own files are not touched. `KIT_SCRIPTS` changed, so `sync` also rewrites
`studio:validate`, `studio:typegen` and adds `serve:out`. 70 tests.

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
