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

**Open the screenshots** in `.cms/checks/site/` and write one verdict line per page and width
(`/about @390: ok | off: <what>`). A JSON number with no screenshot opened is not evidence (this is the
single most common way a page ships broken).

```
node tools/a11y.mjs --serve out --pages <all routes>
```

Pinned local axe. **Serious or critical = BLOCKER.** Then by hand: keyboard path through nav and any
form, visible focus, labels and inline errors, reduced motion honoured.

## Security and launch readiness

```
node tools/preship.mjs --audit
```

Security floor age and `next` / React versions · secrets or anything that looks like a key in
`NEXT_PUBLIC_*` · `.env*` tracked in git · `public/_peer/` stand-ins · `[[PENDING]]` in `src/` ·
`public/_headers` present with CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy ·
`dangerouslyAllowSVG` · package scripts that deploy, push or delete · `npm audit` high and critical in
runtime dependencies · kit files edited in the client repo.

## SEO

Home + each key route + one collection item:

- sitemap lists every indexable route **including published Sanity slugs**, and nothing else
- robots allows the public site; the Studio is not indexed
- absolute canonical per route · no accidental `noindex` · `noIndex` documents excluded from the sitemap
- unique title (~60) and description (~155) per URL · one `h1` · logical headings
- OG title, description and image resolve · JSON-LD valid (Organization/LocalBusiness + WebSite,
  BreadcrumbList on nested routes) · NAP matches `siteSettings`
- multi-language: `hreflang` pairs plus `x-default`, every language URL in the sitemap

## The editor path (needs the test Sanity project)

On the **free test project** — never a client's real one. An editor must be able to:

1. create a page, give it a slug, add sections, publish it
2. reorder two sections and see the new order after the rebuild
3. change a heading and an image (with alt) and see it live
4. hit a validation message when a required field is empty — and understand it
5. find the new page in the sitemap

Not set up yet → say so and leave it open. `/publish` will not pass without it; a CMS nobody can edit
is not a CMS.

## Verdict

**BLOCKER** = cannot publish. **HIGH** = fix, or write down why not, before publish. **WARN** = note it.

Clean run → write `clean`, the date and the commit SHA into `STATE.md` → Test runs.

```
**Done:** /test · <n> routes × 390/768/1440 · BLOCKER <n> · HIGH <n> · axe serious/critical <n>
**Evidence:** .cms/checks/site-check.json · a11y-*.json · preship.json · verify ✓ · build:mock ✓
**Blockers:** <each: route@width · check · detail>
**High:** <each>
**Open:** <[[PENDING]] count · empty ImageSlots · editor path if not run>
**Needs you:** 1. Fix every Blocker and High now? [ok]
**Next:** /fix <first blocker>  —  or /publish when clean.
```
