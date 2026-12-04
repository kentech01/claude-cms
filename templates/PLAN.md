# PLAN.md — [client name — from the landing repo] · CMS site

| | |
|---|---|
| Kit | claude-cms **[VERSION]** |
| Landing repo continued | `Thrio/[slug]` · branch `cms` |
| Status | ⬜ Draft → ⬜ Confirmed → ⬜ In build → ⬜ Tested → ⬜ Launched |
| Updated | [date] |

`[REQUIRED]` blocks the next stage. `(default)` = keep unless overridden.
`[from the landing repo]` = phase B fills it from the repo as evidence — **never asked**. Missing facts
→ `[[PENDING: what is needed]]`, never invented.

Commands: `/start-implement <slug>` → `/test` → `/publish` · `/status` any time · `/fix <issue>`.

---

## Overview

| Field | Value |
|---|---|
| Client | [from the landing repo] |
| What the business is | [from the landing repo] |
| Primary goal (one action) | [from the landing repo — what the primary CTA asks for] |
| Languages (ISO) · main | [from the landing repo — layouts and route groups] |
| Live domain | [REQUIRED at /publish — deferred: build with the existing Vercel host as `metadataBase` (`.claude/rules/seo.md`)] |
| Studio editor at build time | [the Thrio operator running this project — the client's editors are invited at /publish] |
| Rebuild time told to the client | [after /publish] |

## Conversion

Only channels that are on. A channel without its data is hidden. **No inbox → no form:** with no
existing email address the contact form is not built at all — not a disabled one, not a fake endpoint.

| Channel | Detail |
|---|---|
| [phone / WhatsApp / email / booking URL / form / store visit] | |

| Field | Value |
|---|---|
| Primary CTA label | [from the landing repo — header, footer and hero CTAs] |
| Form inbox | [an existing address, else `N/A` — with `N/A` no form is built] |
| Regulated products · age gate | [none / alcohol / tobacco / medicines · yes/no, legal age 18] |

## Tokens — locked

Read from the landing repo. **A CMS run never changes a token.** Record them so a drift is visible.

| Group | Source file | Note |
|---|---|---|
| colour · type · space · radius · motion | [`app/globals.css`, or `src/app/globals.css` — this repo's own layout] | locked |
| fonts (max 2) | [`next/font` in the root layout] | locked |

## Band inventory → blocks

One row per archetype found in the landing page. With **New section archetypes** below, this table is
the content model's block list.

| Archetype | Component | Slots (heading · body · media · CTA) | Copy budget (chars) | Sanity block |
|---|---|---|---|---|
| [REQUIRED after phase B] | | | | |

## Sitemap

Status: `live` · `hidden` · `deferred`.

These seven rows are the **default sitemap**, written without asking (rule D2b). They stand unless the
user says otherwise; a page is added or dropped only on a client brief in the repo, or a later message.
Mark every section either `reuse` (an archetype from the band inventory above) or `new` (one from New
section archetypes below) — `cms:state` reads these marks, so an unmarked section is reported.

**Every page carries at least one `new` archetype** (rule D2). A page built only from landing
archetypes is the same sections reordered, which is exactly what a client notices. And **reuse is
capped at 3 pages besides the landing** per archetype (D2c) — see Archetype use below.

| Page | Route | Status | Sections (archetype · reuse/new) | Content source | Visitor action |
|---|---|---|---|---|---|
| Home | `/` | live | the landing page's bands, in order · all `reuse` — **never redesigned or rewritten** | Sanity `page` | the primary CTA |
| About | `/about` | live | [e.g. hero `reuse` · story `new` · team grid `new`] | Sanity `page` | read, then the primary CTA |
| Services | `/services` | live | [e.g. hero `reuse` · service detail list `new` · step/process row `new` · CTA `reuse`] | Sanity `page` | pick a service, then the primary CTA |
| Gallery | `/gallery` | live | [e.g. gallery `reuse` · captioned set `new` · CTA `reuse`] | Sanity `page` | look, then the primary CTA |
| Contact | `/contact` | live | [e.g. contact `reuse` · hours/location `new`] — plus the form only if there is an inbox | Sanity `page` | call or WhatsApp |
| Privacy | `/privacy` | live | — | code shell, text `[[PENDING]]` | read |
| 404 | — | live | — | code | match the system |

## Archetype use

Derived from the Sitemap above — **the Sitemap is the source of truth**; this table is here so the reuse
count is visible before intake is approved. `npm run cms:state` counts the same thing and holds the
model stage on a breach.

One row per archetype. "Pages besides the landing" is the number the cap applies to: **at most 3** for
a reused landing archetype (D2c). A `new` archetype is never capped — it was designed for its page.

| Archetype | reuse / new | Pages using it | Pages besides the landing |
|---|---|---|---|
| [e.g. hero] | reuse | [/about, /services, /contact] | [3 — at the cap] |
| [e.g. team grid] | new | [/about] | [1] |

## New section archetypes

Sections this site needs that the landing page has no band for. **Taken as part of the intake
defaults, with the sitemap** — nothing here is a question, and phase G builds nothing that is not in
this table.

Each one is built **only from the locked tokens and the existing UI primitives** (no new colour, type
step, spacing value, radius, easing, font or icon set; the shared reveal wrapper), and each becomes
**its own Sanity block** with a preview and copy-budget validation, exactly like the existing ones.
Rules D1, D2, D2a in `docs/RULES.md`.

| Archetype | For which page | What it is | Slots | Copy budget (chars) | Sanity block | Approved |
|---|---|---|---|---|---|---|
| [e.g. serviceDetailList] | [/services] | [one row per service: name, what it includes, price or `[[PENDING]]`] | [heading · items[] · CTA] | | [serviceDetailListBlock] | ⬜ |
| [none — every page reuses an existing archetype] | | | | | | |

Common ones, when a page needs them: service detail list · step/process row · pricing table · FAQ
accordion · team grid · hours/location block. Not a licence to invent: if it is not in this table when
intake is confirmed, it is not built.

## Content model

Shape and rules: `.claude/rules/content-model.md`. **Confirmed before any schema code.**

| Type | Purpose | Key fields |
|---|---|---|
| `siteSettings` | one source for name, NAP, channels, nav labels, default SEO | [REQUIRED] |
| `page` | every CMS page | title · slug · seo · sections[] |
| `seo` | shared object | title · description · ogImage · noIndex |
| [one block per archetype — band inventory + approved new archetypes] | | |
| [collection, only if asked] | | |

Confirmed: ⬜  ·  Date: ____  ·  By: ____

## Content checklist

| Asset | Who | Status |
|---|---|---|
| Copy for the new pages | [Client / Thrio] | Pending |
| Facts a page needed and nobody gave — each `[[PENDING]]`, never invented (C13) | Client | [e.g. year founded, price list, team names] |
| Photos for new slots | Client | Pending — `public/` in the landing repo is the asset source until then |
| Privacy (and Terms if they sell) | Client / lawyer | Pending |
| Editor email(s) for the client's own editors | Client | at /publish handoff |

## Ops

| Field | Value |
|---|---|
| GitHub repo · branch | `Thrio/[slug]` · `cms` |
| Host | Cloudflare Workers static assets [+ the form Worker, only if a form was built] |
| Sanity organisation | `okvwvvxjr` (Thrio) — every client project is created inside it; never a new org |
| Sanity project ID · dataset | [REQUIRED when created] · `production` |
| Studio URL | `[slug].sanity.studio` |
| `metadataBase` at build time | [the existing Vercel host — swapped for the live domain at /publish] |
| Preview URL · live URL | [after /publish] |
| DNS records given to Ken | [exact records, date] |
| Deploy hook | exists in the Sanity webhook settings · rotate by [date] — **never the URL here** |
| Analytics | Cloudflare Web Analytics (cookieless) |
| Form backend | [Cloudflare `send_email` binding / provider / `N/A` — `N/A` means no form was built] |
| Lighthouse (prod, mobile, median 3) | [after /publish] |
| Account owner after launch · Thrio access kept? | [REQUIRED] |

## Proposed rule changes

Rules the kit does **not** have, that this project would want. A row here changes nothing on its own —
it is the request. The rule moves only in `claude-cms`, with a version.

| Rule now | Proposed | Why | Decision |
|---|---|---|---|
| **The agent never pushes** (E7). Every commit stays local until a person pushes | Keep it for the agent, and make the **`cms` branch pushable by a person** as a normal step at the end of a phase: `git push -u origin cms`. The agent would print the command, never run it, and `main` would stay untouched | A3 says to move between machines through GitHub, which needs the branch to exist there; and a `cms` branch that only lives on one laptop is a day's work with no backup. The reason the agent must not push is unchanged — a push is public and irreversible, and the kit has no way to know a commit is ready to be seen | ⬜ not approved — **default stays never push** |

## Decisions

Every choice made without a rule: defaults accepted at intake, the countdown strip removed, a server
need (OpenNext), waivers, anything the client accepted as-is.

| Date | Decision | Why | Who |
|---|---|---|---|
| | sitemap: the seven default pages | intake default, not asked (D2b) | kit |
| | collection: none · age gate: none · org: Thrio | intake defaults, not asked (D2b) | kit |
| | copy: built from the approved landing copy | intake default — new copy is not waited for | kit |
| | intro of `<route>` reuses "<the landing sentence>" | the client's own approved words; to confirm | kit |

## Publish gate

- [ ] `STATE.md` → Test runs has a `clean` row for the current commit
- [ ] coordinator's publish go-ahead in `STATE.md` → Approvals
- [ ] no `[[PENDING]]` under the code root · `public/_peer/` gone · empty `ImageSlot`s accepted in writing
- [ ] `node tools/preship.mjs --audit` no BLOCKER · security floor < 30 days
- [ ] every page: `check-site` no BLOCKER · axe no serious/critical
- [ ] SEO: sitemap includes Sanity slugs · robots · canonical · JSON-LD · hreflang if multi-language
- [ ] editor path proven on the test project · `docs/editor-guide.md` written
- [ ] domain and numbers live; WhatsApp tested end to end, and the form too if one was built
- [ ] accounts, env-var names and rotation dates recorded in Ops

## Out of scope

Unless expanded in writing: redesign or new tokens · new languages beyond Overview · migrating an
existing CMS · search · e-commerce (cart, checkout, orders) · professional copy, photography or logo ·
SEO after launch · dark mode · paid typefaces.
