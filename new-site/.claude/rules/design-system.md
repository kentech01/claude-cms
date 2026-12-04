# Design system

This file replaces what an approved landing page used to supply. It is a **grammar, not a catalogue**:
it has to let you design sections nobody has seen yet and have them belong to the same site.

Source for all starting values: `docs/design-flow.md`. Its dimensions and timings are **starting values
on a 1440 × 900 canvas** — tune them against the real copy and the real photographs, then record what
you tuned in `DESIGN.md`.

## Invariants — never changed, locked by the Phase 1 approval

| What | Value |
|---|---|
| Gutter, shell | `clamp(20px, 4.2vw, 72px)`, max `1480px` |
| Spacing scale | `4, 8, 12, 16, 24, 32, 48, 64, 96` — nothing outside it |
| Section padding | `clamp(56px, 8vh, 120px)` |
| Type roles | H1, H2, H3, card-heading, lede, body, nav, label, number — **9 roles, never a 10th** |
| Color roles | page, surface, ink, ink-2, divider, dark, primary, focus, feedback |
| Radius family | `24 / 16 / 12` |
| Easing | one family: `cubic-bezier(.19,.72,.14,1)` |
| Durations | entrance `320–520ms`, stagger `45–75ms`, feedback `150–220ms` |
| Floors | tap target `44px`, visible focus ring, AA contrast |

`node tools/system-lint.mjs` checks the first seven of these against the built site. A hex, a literal
`font-size` or a second easing outside the token file is a BLOCKER; a spacing value off the scale or a
radius outside the family is a HIGH.

## Free variables — where you design

Column count and split (`1fr/1fr`, `5fr/7fr`, 12 tracks) · where media sits (left, right, behind,
above, full-bleed) · which surface (card, dark band, tinted) · the composition (label+title+grid,
sticky anchor+track, horizontal rail, definition rows) · the content shape · the density and where the
eye stops.

Everything in this list is yours to decide per section. Nothing in the table above is.

## Form heuristic — derive the form from the content, not from taste

| The content is… | The form |
|---|---|
| 3–6 comparable things | card grid, equal tracks |
| two things in tension | split `1fr/1fr` |
| a sequence where order matters | numbered steps, or the sticky chapter |
| one thing needing room | split `5fr/7fr` with media |
| many things to browse | horizontal track, cards `clamp(280px,38vw,620px)` |
| numbers | 12-track metrics grid, lead spanning 4–5 |
| question and answer | disclosure list |
| attributes of a single thing | definition rows, 2 columns |
| a visual choice (wood, fabric, color) | swatch grid, image-led |
| physical information (address, hours) | split: map + info |
| tiers with hierarchy (pricing) | 3 columns, one emphasized |
| before / after | equal pair, or a slider |

One filter before any section: **which visitor decision does this serve?** No answer means the section
should not exist. (That is the third column of §1 in `docs/design-flow.md`, and it applies to every new
section, not only the homepage's.)

Without the filter, a page grows sections because the page looked short — and a section that serves no
decision is the one the client asks to remove after it is built.

## Section brief — required before any code

```
Section:      <name>
Page:         <page>
Decision:     "<the visitor question it answers>"
Content:      <shape and count>
Form:         <desktop layout → what changes at narrow width>
Surface:      <which color role>
Type roles:   <which of the 9>
Motion:       <which entry, which timing>
New tokens:   none | <proposal for DESIGN.md>
```

Write the brief, then the code. A section coded before its brief is a section whose form came from the
last one you built.

## The iron rule

> A new section may invent **composition**. It may never invent **tokens**.

Zero new hex. Zero literal `font-size`. Zero second easing. Zero radius outside the family. Zero
spacing off the scale.

If a section genuinely needs a new token, it does **not** go in the section — it goes to `DESIGN.md` as
a proposal and waits for the user's approval. Once approved it is available site-wide, to every page.

Without this, six pages in there are fourteen greys and five radii — each one defensible on the day it
was added, and together a site that no longer looks designed. It is also unfixable later: there is no
way to tell which of the fourteen was the real one.

## Budget

- **At most 3 new section types per page.** A page needing a fourth is a page whose content has not
  been grouped yet.
- The sticky chapter effect (`docs/design-flow.md` §7): **once per site.** Never repeated. Used twice
  it stops reading as the site's one distinctive moment and starts reading as a tic.
- **Every new section is registered in `DESIGN.md` once built** — name, decision, form, type roles,
  surface. Later pages then reuse it instead of inventing a near-duplicate, which is how a band library
  of six becomes a band library of nineteen.
