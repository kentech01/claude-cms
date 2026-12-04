# DESIGN.md — [client name] · locked design system

| | |
|---|---|
| Kit | claude-cms **[VERSION]** · new-site flow |
| Status | ⬜ Draft → ⬜ **Approved (tokens locked)** → ⬜ In build → ⬜ Launched |
| Approved by · date | [the user's own words — never assumed] |
| Updated | [date] |

This file is the design system. After the Approved row is filled in, **nothing here changes without the
user's approval** — no re-theming, no tenth type role, no second easing
(`.claude/rules/design-system.md`). Starting values and the reasoning behind them: `docs/design-flow.md`.

`[[PENDING: …]]` marks something not yet supplied. No hex is locked until the logo lands.

---

## Direction

| Field | Value |
|---|---|
| Direction | [Clean / Warm / Bold] |
| Why, in one line | [the business and the visitor it serves — never a taste] |
| Logo | [path in `public/`, SVG or transparent PNG — else `[[PENDING: logo]]`] |
| Reference sites (rhythm and density only) | [two URLs the user named — never copied appearance] |
| Photography | [what exists, and how airy or dense it makes the page read] |
| Icon set | [one set, named] |
| Fonts (max 2) | [family · role] |

## Colour roles — nine, no tenth

Derived from the logo: one primary, two secondaries. Every other value is a neutral or a state.

| Role | Value | Used for |
|---|---|---|
| page | [hex] | the main reading surface |
| surface | [hex] | cards, forms, isolated groups |
| ink | [hex] | headings and body |
| ink-2 | [hex] | metadata, hints, supporting copy |
| divider | [hex] | rules and quiet card edges |
| dark | [hex] | story band, opening overlay, closing panel |
| primary | [hex] · hover [hex] | the primary action |
| focus | [hex] on light · [hex] on dark | the keyboard focus ring |
| feedback | success [hex] · error [hex] | status messages |

Contrast checked at AA for every pairing actually used, light and dark.

## Type roles — nine, no tenth

| Role | Size | Line-height | Weight · treatment |
|---|---|---|---|
| H1 | [clamp(…)] | [—] | [—] |
| H2 | [clamp(…)] | [—] | [—] |
| H3 | [clamp(…)] | [—] | [—] |
| card-heading | [—] | [—] | [—] |
| lede | [—] | [—] | [—] |
| body | [—] | [—] | [—] |
| nav | [—] | [—] | [—] |
| label | [—] | [—] | [—] |
| number | [clamp(…)] | [—] | [tabular figures] |

## Invariants

| What | Value |
|---|---|
| Gutter, shell | `clamp(20px, 4.2vw, 72px)`, max `1480px` |
| Spacing scale | `4, 8, 12, 16, 24, 32, 48, 64, 96` |
| Section padding | `clamp(56px, 8vh, 120px)` |
| Radius family | `24 / 16 / 12` |
| Easing | `cubic-bezier(.19,.72,.14,1)` — one family |
| Durations | entrance `320–520ms` · stagger `45–75ms` · feedback `150–220ms` |
| Floors | tap target `44px` · visible focus ring · AA contrast |
| Token file | [the stylesheet that holds `@theme` — the one place any of this is a literal] |

Anything tuned away from `docs/design-flow.md`'s starting values is written here with the reason.

## Section registry — every band, added as it is built

One row per section type, written **when it is built**, so a later page reuses instead of inventing a
near-duplicate. Scope: `global` · `homepage` · `shared` · `<page type>`.

| Section | Scope | Visitor decision it serves | Form | Surface | Type roles | Motion |
|---|---|---|---|---|---|---|
| [header] | global | [can I find the part I came for?] | | | | |
| [footer] | global | | | | | |
| | | | | | | |

Budget (`.claude/rules/design-system.md`): at most **3 new section types per page**; the sticky chapter
**once per site**.

## Page recipes — written before any page is built

| Page | Route | Bands, in order | New sections | CMS freedom |
|---|---|---|---|---|
| Home | `/` | [opening → … ] | [≤ 3] | free page builder |
| | | | | [fixed structure] |

`fixed structure` = the editor changes text and photos, not order. `free page builder` = the homepage
and campaign pages only (`.claude/rules/multi-page.md`).

## New token proposals — waiting for approval

A section that needs a token it does not have proposes it **here** and waits. It is never added inside
the section that wanted it. Once approved it is available site-wide.

| Proposed | What it is | Which section asked | Why no existing token fits | Approved? |
|---|---|---|---|---|
| | | | | |

## Decisions

| Date | Decision | Why |
|---|---|---|
| [date] | [direction, a tuned value, an approved token, a deviation] | |
