# Multi-page

A site is not a homepage with extra routes. This file covers the band library every page draws from,
how a page is composed out of it, and what each page owes on its own.

## Band library

| Scope | Bands |
|---|---|
| Global | header, footer |
| Homepage only | the full opening — `85–100svh`, media, scroll handoff (`docs/design-flow.md` §4) |
| Shared | introduction + facts · offering (2–3 columns) · split feature · proof (testimonial / metrics / logos) · story or process chapter · gallery track · FAQ disclosure · closing CTA · contact |
| New for multi-page | **page header** · **listing grid** (filters + pagination) · **detail body** · **related items** |

The four multi-page bands are the ones a one-page site never needed. They are built once, from the
locked tokens, and reused on every page of their type.

## Pages are combinations of bands

Write the page recipe table into `DESIGN.md` **before** building any page. Deciding the recipe in the
file costs a minute; discovering it while building costs the page.

| Page | Bands, in order |
|---|---|
| Home | opening → intro+facts → offering → gallery → story → proof → CTA |
| Listing | page header → listing grid (filters) → CTA |
| Detail | page header (breadcrumb) → gallery → detail body + specs → related → CTA |
| About | page header → story → proof → facts → CTA |
| Contact | page header → contact (form + map + hours) |
| 404 | page header → links to home and the main listing |

That is the example shape, not the sitemap. The real recipes come from the pages this client needs, and
each one still obeys the budget in `.claude/rules/design-system.md`: at most three new section types
per page.

## The inner-page hero is not the homepage hero

| | Homepage | Inner page |
|---|---|---|
| Height | `85–100svh` | `380–480px` |
| Media | full-bleed photo or film | flat color, or a quiet photo |
| Content | H1 + two actions + context line | breadcrumb + H1 + one line |
| Scroll handoff | sticky, per `docs/design-flow.md` §4 | none |

Without this split every page reads as a second homepage and the site loses its hierarchy: nothing
tells the visitor whether they are at the front door or three rooms in, and the one full-height opening
stops meaning anything. It also costs a second LCP image on every route for no gain.

## Per-page requirements

- `aria-current="page"` on the active nav item. This is **separate** from the in-page section state in
  `docs/design-flow.md` §3 — one says which page you are on, the other which section you are reading.
  A nav that only does the second leaves no indication of where you are once there are six pages.
- **Breadcrumbs on detail pages**, matching the `BreadcrumbList` JSON-LD.
- `scroll-padding-top` applied on **every** page, not only the first. A fixed header hides the
  destination heading of every anchor that lands without it, and the bug is invisible on the one page
  that was tested.
- A **dropdown only once inline links exceed six**. Below that it hides the navigation behind an extra
  click for nothing.
- Metadata and schema.org per type:

| Page type | Schema |
|---|---|
| home, contact | `LocalBusiness` |
| listings | `CollectionPage` |
| detail pages | `Product` or `Article` |

Unique title and description per route (`.claude/rules/seo.md`), one `h1` per page, canonical absolute.

## CMS freedom per page type

Record in `DESIGN.md` which page is which:

| Freedom | Pages | What the editor changes |
|---|---|---|
| **Fixed structure** | contact, about, detail pages | text and photos, never the order |
| **Free page builder** | the homepage, and campaign pages only | sections, their order, text and photos |

An editor with a free builder on **every** page dismantles the design within a month — not through
carelessness, but because reordering is the only tool the Studio offers them when a page feels wrong. A
fixed page gives them the two things they actually need to change and nothing that can break the
layout.
