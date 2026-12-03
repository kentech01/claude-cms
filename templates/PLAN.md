# PLAN.md — [REQUIRED: CLIENT NAME] · CMS site

| | |
|---|---|
| Kit | claude-cms **[VERSION]** |
| Landing repo continued | `Thrio/[REQUIRED: slug]` · branch `cms` |
| Status | ⬜ Draft → ⬜ Confirmed → ⬜ In build → ⬜ Tested → ⬜ Launched |
| Updated | [date] |

`[REQUIRED]` blocks the next stage. `(default)` = keep unless overridden. Missing facts →
`[[PENDING: what is needed]]`, never invented.

Commands: `/start-implement <slug>` → `/test` → `/publish` · `/status` any time · `/fix <issue>`.

---

## Overview

| Field | Value |
|---|---|
| Client | [REQUIRED] |
| What the business is | [REQUIRED] |
| Primary goal (one action) | [REQUIRED] |
| Languages (ISO) · main | [REQUIRED — read from the landing repo] |
| Live domain | [REQUIRED] |
| Who edits the site (name · email) | [REQUIRED or [[PENDING: editor email]]] |
| Rebuild time told to the client | [after /publish] |

## Conversion

Only channels that are on. A channel without its data is hidden; a form without an inbox is built but
disabled.

| Channel | Detail |
|---|---|
| [phone / WhatsApp / email / booking URL / form / store visit] | |

| Field | Value |
|---|---|
| Primary CTA label | [REQUIRED — from the landing page] |
| Form inbox | [REQUIRED if form, else N/A] |
| Regulated products · age gate | [none / alcohol / tobacco / medicines · yes/no, legal age 18] |

## Tokens — locked

Read from the landing repo. **A CMS run never changes a token.** Record them so a drift is visible.

| Group | Source file | Note |
|---|---|---|
| colour · type · space · radius · motion | [`src/app/globals.css`] | locked |
| fonts (max 2) | [`next/font` in the root layout] | locked |

## Band inventory → blocks

One row per archetype found in the landing page. This table **is** the content model's block list.

| Archetype | Component | Slots (heading · body · media · CTA) | Copy budget (chars) | Sanity block |
|---|---|---|---|---|
| [REQUIRED after phase B] | | | | |

## Sitemap

Status: `live` · `hidden` · `deferred`.

| Page | Route | Status | Sections (archetypes) | Content source | Visitor action |
|---|---|---|---|---|---|
| Home | `/` | live | [REQUIRED] | Sanity `page` | [REQUIRED] |
| [REQUIRED: add rows] | | | | | |
| Privacy | `/privacy` | live | — | code shell, text `[[PENDING]]` | read |
| 404 | — | live | — | code | match the system |

## Content model

Shape and rules: `.claude/rules/content-model.md`. **Confirmed before any schema code.**

| Type | Purpose | Key fields |
|---|---|---|
| `siteSettings` | one source for name, NAP, channels, nav labels, default SEO | [REQUIRED] |
| `page` | every CMS page | title · slug · seo · sections[] |
| `seo` | shared object | title · description · ogImage · noIndex |
| [one block per archetype] | | |
| [collection, only if asked] | | |

Confirmed: ⬜  ·  Date: ____  ·  By: ____

## Content checklist

| Asset | Who | Status |
|---|---|---|
| Copy for the new pages | [Client / Thrio] | Pending |
| Photos for new slots | Client | Pending |
| Privacy (and Terms if they sell) | Client / lawyer | Pending |
| Editor email(s) for the Studio invite | Client | Pending |

## Ops

| Field | Value |
|---|---|
| GitHub repo · branch | `Thrio/[slug]` · `cms` |
| Host | Cloudflare Workers static assets [+ form Worker] |
| Sanity project ID · dataset | [REQUIRED when created] · `production` |
| Studio URL | `[slug].sanity.studio` |
| Preview URL · live URL | [after /publish] |
| DNS records given to Ken | [exact records, date] |
| Deploy hook | exists in the Sanity webhook settings · rotate by [date] — **never the URL here** |
| Analytics | Cloudflare Web Analytics (cookieless) |
| Form backend | [Cloudflare `send_email` binding / provider / N/A] |
| Lighthouse (prod, mobile, median 3) | [after /publish] |
| Account owner after launch · Thrio access kept? | [REQUIRED] |

## Decisions

Every choice made without a rule: defaults accepted at intake, the countdown strip removed, a server
need (OpenNext), waivers, anything the client accepted as-is.

| Date | Decision | Why | Who |
|---|---|---|---|
| | | | |

## Publish gate

- [ ] `STATE.md` → Test runs has a `clean` row for the current commit
- [ ] coordinator's publish go-ahead in `STATE.md` → Approvals
- [ ] no `[[PENDING]]` in `src/` · `public/_peer/` gone · empty `ImageSlot`s accepted in writing
- [ ] `node tools/preship.mjs --audit` no BLOCKER · security floor < 30 days
- [ ] every page: `check-site` no BLOCKER · axe no serious/critical
- [ ] SEO: sitemap includes Sanity slugs · robots · canonical · JSON-LD · hreflang if multi-language
- [ ] editor path proven on the test project · `docs/editor-guide.md` written
- [ ] domain, inbox and numbers live; form and WhatsApp tested end to end
- [ ] accounts, env-var names and rotation dates recorded in Ops

## Out of scope

Unless expanded in writing: redesign or new tokens · new languages beyond Overview · migrating an
existing CMS · search · e-commerce (cart, checkout, orders) · professional copy, photography or logo ·
SEO after launch · dark mode · paid typefaces.
