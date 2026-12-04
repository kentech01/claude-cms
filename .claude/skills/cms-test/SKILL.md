---
name: cms-test
description: >-
  Runs /test — the full proof gate before publishing a CMS site: clean install,
  verify, mock build, Sanity schema and typegen, check-site at 390/768/1440, axe,
  preship audit (floor, secrets, PENDING, headers), the SEO list, and the editor
  path on the test Sanity project. Produces the BLOCKER/HIGH list and records the
  result in STATE.md.
---

# CMS test

Run every step even if an early one fails — the point is one complete list, not the first error. One
plain command per call. Record the run in `STATE.md` → Test runs; `/publish` reads it.

## Build and content

| # | Command | BLOCKER when |
|---|---|---|
| 1 | `npm ci` | the lockfile does not match `package.json` (a clean machine would fail) |
| 2 | `npm run verify` | any lint, type or build error |
| 3 | `npm run build:mock` | any route fails to render from the fixtures, or `out/` is not written |
| 4 | `npm run studio:validate` | schema invalid |
| 5 | `npm run studio:typegen` | typegen fails, or a GROQ result is untyped |

Steps 1–5 need no cloud project. If 3 passes but the live dataset fails, the fixtures have drifted from
the queries — fix the fixtures, not the query.

## Visual and runtime

```
node tools/check-site.mjs --serve out --qa --pages <all routes>
```

390 / 768 / 1440. Catches what "looks done" hides: horizontal overflow, console and CSP errors, failed
requests, broken images, render loops, missing viewport meta, wrong `h1` count, off-centre blocks,
off-scale spacing, uneven sibling gaps, overlapping text, small tap targets, oversized images, empty
image slots, leftover `[[PENDING]]` and `_peer/` references.

What it no longer reports, because each was a false HIGH by the hundred: spacing that comes from a
declared token (a `clamp()` gutter resolves to a fractional px and is still on the scale — judged per
property, so a hand-written value on the same element is still caught), content inside a closed
`<details>`, focus-only hidden links such as a skip link, and elements pinned to the viewport
(`fixed` / `sticky`), which are measured in different coordinates from everything else. Add
`--hide-fixed` to keep a sticky header out of the full-page capture; every check still runs against the
real page.

**Open the screenshots** in `.cms/checks/site/` and write one verdict line per page and width
(`/about @390: ok | off: <what>`). A JSON number with no screenshot opened is not evidence (this is the
single most common way a page ships broken).

```
node tools/a11y.mjs --serve out --pages <all routes>
```

Pinned local axe, run with **reduced motion emulated and after animations settle** — text that fades in
used to be sampled mid-fade and reported as a contrast failure. **Serious or critical = BLOCKER.** Then
by hand, on **every** page — axe sees none of these (`code-conventions.md` → Page openings):

- the first section **renders visible** in the static HTML; a page with no hero still has a first
  screen and must not open blank and fade in
- every **horizontal rail** (gallery, card row) scrolls with the keyboard alone
- each control's **accessible name contains its visible text** — "Menu" in the Menu button's name
- a **snapped rail** has `scroll-padding-inline`, so the first card is not flush to the edge
- plus: keyboard path through nav and any form, visible focus, labels and inline errors, reduced motion
  honoured

## Security and launch readiness

```
node tools/preship.mjs --audit
```

Security floor age and `next` / React versions · secrets or anything that looks like a key in
`NEXT_PUBLIC_*` · `.env*` tracked in git · `public/_peer/` stand-ins · `[[PENDING]]` under the code root ·
`public/_headers` present with CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy ·
`dangerouslyAllowSVG` · package scripts that deploy, push or delete · `npm audit` high and critical in
runtime dependencies · kit files edited in the client repo.

An audit high is **patched, not discussed**: `fixAvailable` → an exact-version `overrides` entry,
`npm install`, `npm run verify`; only what has no patch inside the major is accepted in
`security-advisories.json` with the kit's default approver and a 90-day review date (`stack.md`).

## SEO

Home + each key route + one collection item:

- sitemap lists every indexable route **including published Sanity slugs**, and nothing else
- robots allows the public site; the Studio is not indexed
- absolute canonical per route · no accidental `noindex` · `noIndex` documents excluded from the sitemap
- unique title (~60) and description (~155) per URL · one `h1` · logical headings
- OG title, description and image resolve · JSON-LD valid (Organization/LocalBusiness + WebSite,
  BreadcrumbList on nested routes) · NAP matches `siteSettings`
- multi-language: `hreflang` pairs plus `x-default`, every language URL in the sitemap

## Clicking through the build

```
npm run serve:out
```

`out/` at `http://127.0.0.1:4321/` until Ctrl-C, so a person can click every route in a browser. It is
long-running: **tell the person the command and the URL, do not run it and wait on it.**

**Where "localhost" is:** `127.0.0.1:4321` here, and `localhost:3333` for the Studio preview, are on
**the machine that runs the command** — the operator's own machine. They are not reachable by anyone
else and are not a link to send the client. The shareable preview URL comes from `/publish`. Say which
machine it is in the report, so nobody waits for a URL that was never going to open for them.

## The editor path (needs the test Sanity project)

On the shared **test project** — never a client's real one. It lives in organisation `okvwvvxjr` like
every client project (B7b) and was created the same way, by a person with the `sanity` CLI, never
through MCP. Point the Studio at it with `npm --prefix studio run preview` (`sanity-studio` § 6: the two
targets are committed, non-secret ids in `studio/sanity.config.ts`; seeding is
`npm --prefix studio run seed:test`). An editor must be able to:

1. create a page, give it a slug, add sections, publish it
2. reorder two sections and see the new order after the rebuild
3. change a heading and an image (with alt) and see it live
4. hit a validation message when a required field is empty — and understand it
5. find the new page in the sitemap

Not set up yet → say so and leave it open, naming what is missing: the test project id in
`studio/sanity.config.ts`, or the project itself (`sanity init --organization okvwvvxjr`, by a person).
`/publish` will not pass without this path; a CMS nobody can edit is not a CMS.

## Verdict

**BLOCKER** = cannot publish. **HIGH** = fix, or write down why not, before publish. **WARN** = note it.

**Fix everything that needs no client input — do not ask first.** Spacing, a11y, metadata, headers, a
keyboard rail, an accessible name, a missing header line, an advisory with a patch: fix it, re-run the
step that found it, and report the run as it ended. Three rounds at most, then list what is left with
what you tried. A finding only reaches `Needs you:` when it needs a **client fact or file** — which is
a `[[PENDING]]` line, not a question — or when the only fix would change the approved design or the
locked plan. Asking permission to fix a finding is not worth a round trip — the answer is always yes.

## What makes a run `clean`

A run is `clean` when **BLOCKER is 0 and every HIGH is either fixed or explained** — and an explained
HIGH does not stop it being clean. To explain one, write the finding and why it is correct as-is in
`PLAN.md` → Decisions, and count it in the run's **Explained HIGH** column. Anything else leaves the
run `not clean`.

What an explanation looks like: a finding the tools cannot judge from outside — a deliberate asymmetry,
a tap target that is a decorative link inside a sentence, a gap that differs because the last card
wraps. What it is not: a BLOCKER, an axe serious/critical violation, or a HIGH written off without a
reason. If you cannot say why it is right, it is not explained — fix it.

Write the **exact word** `clean` or `not clean` in the Result cell. `/publish` matches that cell
exactly, so "clean (3 explained)" or "mostly clean" reads as not clean and the gate stays shut; the
counts belong in the HIGH and Explained HIGH columns.

Clean run → write `clean`, the date and the commit SHA into `STATE.md` → Test runs.

```
**Done:** /test · <n> routes × 390/768/1440 · BLOCKER <n> · HIGH <n> · axe serious/critical <n>
**Evidence:** .cms/checks/site-check.json · a11y-*.json · preship.json · verify ✓ · build:mock ✓
**Blockers:** <each: route@width · check · detail>
**High:** <each>
**Open:** <[[PENDING]] count · empty ImageSlots · editor path if not run>
**Needs you:** nothing | <only a client fact, or a fix that would change the approved design>
**Next:** /fix <first blocker>  —  or /publish when clean.
```
