---
name: cms-pages
description: >-
  Two jobs for /start-implement phases F and G — rewiring the landing page's
  existing band components to take their content from Sanity as typed props, and
  building the new pages of the full site from the same band grammar with
  PendingText, ImageSlot and [[PENDING]] for anything the client has not sent. Use
  after the Studio and schema exist.
---

# CMS pages

Rules: `.claude/rules/code-conventions.md`, `.claude/rules/seo.md`,
`.claude/rules/content-model.md`. **The design is already decided** (`CLAUDE.md`): tokens, fonts,
icons and the reveal grammar are locked and the landing page is never redesigned. New *sections* are
allowed — from those locked parts, and only from the approved plan.

---

## Part 1 — Wire the existing bands (phase F)

Band by band, in page order. One band per pass.

1. **Read the component** as it is. Note every piece of content it hardcodes or imports from the
   repo's copy module (`content/` or `lib/`).
2. **Give it typed props** matching its Sanity block. The component stops importing content; the page
   passes it in. It never imports the Sanity client and never fetches.
3. **Page-level query.** The route's Server Component calls one query from `src/sanity/queries.ts`,
   maps `sections[]` to components through a single `_type → component` registry, and passes props.
   Unknown `_type` renders nothing and logs once in development — never a crash, never a raw dump.
4. **Metadata and sitemap**, per `seo.md`: `generateMetadata` from the document's `seo` falling back to
   `siteSettings.defaultSeo` — `metadataBase`, canonical, OG, nothing hardcoded in a component — and
   `sitemap.ts` gains the published Sanity slugs, `noIndex` documents excluded.
5. **Prove it:** `npm run verify`, then `npm run build:mock`, then
   `node tools/check-site.mjs --serve out --pages <route>` — no BLOCKER. Commit.

A band that renders identically before and after the rewire is a correct rewire. If it moved, the props
lost something — fix that, do not adjust the CSS.

---

## Part 2 — Build the new pages (phase G)

One page per pass, in `PLAN.md` sitemap order.

1. **Read the plan row**: route, the archetype per section (each marked *reuse* or *new*), the visitor
   action.
2. **Reuse first, then build what the page actually needs.** Reusing a band with different content is
   the point of the block model — a services page may well be the feature strip + a CTA band + the
   contact band, restyled by content and not by new CSS. But a page that needs something the landing
   page has no band for gets a **new archetype**: a service detail list, a step/process row, a pricing
   table, an FAQ accordion, a team grid, an hours/location block. The landing inventory alone is what
   made four pages read as the same sections reordered.

   A new archetype is only ever built from the approved plan (`PLAN.md` → New section archetypes), and
   only like this:

   - **From the locked tokens and the existing UI primitives** — no new colour, type step, spacing
     value, radius, easing, duration, font or icon set, and the shared reveal wrapper, never a one-off.
     That is what keeps it reading as the same site.
   - **Its own Sanity block** under the same contract as the existing ones: slots and nothing else, a
     preview, copy-budget validation (`.claude/rules/content-model.md`), and its own
     `data-band="<archetype>"` so the check tools report against it.
   - **The landing page is not touched** — a new archetype is for the new pages, never retro-fitted
     into the page the client approved.

   Nothing outside the approved list: an archetype you find you want mid-page means the page plan is
   wrong — ask once, and only build it once `PLAN.md` says so.
3. **Content** — in this order, no question asked:
   - copy the client sent → into Sanity (and the mock fixture)
   - **a new page's intro or lead → sentences from the approved landing copy, word for word.** The
     client approved those words, so reusing one invents nothing: lift whole sentences from `content/`
     or `lib/` — never paraphrased, never two halves stitched into a claim they never made, never one
     whose facts do not hold on this page. Log each reuse in `PLAN.md` → Decisions and in the client
     message, to confirm later. It must read as if written for the page, or `PendingText` is better
   - copy they have not sent and no landing sentence covers → `<PendingText lines={n}>` with `n` from
     the band's copy budget
   - photo they have not sent → `<ImageSlot ratio="…" />`
   - a fact nobody has → `[[PENDING: what is needed]]`
   - never lorem, never invented prices, hours, ratings or legal text
4. **Channels:** a channel without its data stays hidden — no phone button without a number. **No
   inbox → no form:** with no existing email address the contact form is not built at all — no fields,
   no disabled form, no "opens soon" notice, no fake endpoint and no `/api/*` Worker. The contact page
   carries the channels that do work.
5. **Legal pages:** headings and structure only; the text is `[[PENDING]]` until the client or their
   lawyer supplies it. Never write privacy or terms copy.
6. **A11y as you go:** one `h1`, logical headings, real `alt`, keyboard path through any new
   interaction, visible focus, touch targets ≥ 44×44. Then the four that shipped broken once — the
   rules and the reasons are in `code-conventions.md` → Page openings, rails and controls, and each
   needs checking **by hand**: the page's first section renders visible (no blank fade-in on a page
   with no hero) · a horizontal rail scrolls by keyboard · a control's accessible name contains its
   visible text · a snapped rail has `scroll-padding-inline: var(--gutter)`.
7. **Prove it:** `npm run verify`, `npm run build:mock`,
   `node tools/check-site.mjs --serve out --pages <route>` — no BLOCKER. Open the screenshots and write
   one verdict line per width. Commit, add the page row to `STATE.md`.

Max 3 fix rounds or 45 minutes per page; then commit, write `needs review` with the reason in
`STATE.md`, and move on. A stuck page must not stop the site.

---

## Never

Several routes in one pass · raw px or hex in markup · new tokens, a new font or a second icon set · a
one-off reveal instead of the shared wrapper · redesigning the landing page · content fetched inside a
band component · a page shown without `check-site` output · copy invented, or a landing sentence
paraphrased, to fill a slot · **a section whose archetype is not in the approved plan — reused or new**
· a new archetype without its own block, preview and copy budget.

## Report per page (≤ 10 lines)

```
**Done:** <route> · sections: <archetype (reuse|new)> · round <n>
**Evidence:** verify ✓ · build:mock ✓ · check-site <route>: BLOCKER 0 · HIGH <n>
**390:** ok | off: <what>   **1440:** ok | off: <what>
**Open:** <[[PENDING]] items · empty ImageSlots on this page>
**Needs you:** nothing
**Next:** <next route> (or /test after the last page).
```
