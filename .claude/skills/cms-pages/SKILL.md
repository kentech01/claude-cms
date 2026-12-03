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
`.claude/rules/content-model.md`. **The design is already decided.** Tokens, fonts, the icon set and
the shared reveal/motion grammar are locked, and the landing page itself is never redesigned. New
*sections* are allowed where a page needs one — built from those locked parts, and only from the
approved plan.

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
4. **Metadata.** `generateMetadata` from the document's `seo`, falling back to
   `siteSettings.defaultSeo`. `metadataBase`, canonical, OG. Nothing hardcoded in a component.
5. **Sitemap.** `sitemap.ts` gains the published Sanity slugs; `noIndex` documents are excluded.
6. **Prove it:** `npm run verify`, then `npm run build:mock`, then
   `node tools/check-site.mjs --serve out --pages <route>` — no BLOCKER. Commit.

A band that renders identically before and after the rewire is a correct rewire. If it moved, the props
lost something — fix that, do not adjust the CSS.

---

## Part 2 — Build the new pages (phase G)

One page per pass, in `PLAN.md` sitemap order.

1. **Read the plan row**: route, the archetype per section (each marked *reuse* or *new*), the visitor
   action.
2. **Reuse first, then build what the page actually needs.** Reusing a band with different content is
   the point of the block model, so a services page may well be the feature strip + a CTA band + the
   contact band, restyled by content and not by new CSS. But a page that needs something the landing
   page has no band for gets a **new archetype** — a service detail list, a step/process row, a pricing
   table, an FAQ accordion, a team grid, an hours/location block. Composing every page out of the
   landing inventory alone is what made About, Services, Gallery and Contact read as the same sections
   reordered.

   A new archetype is only ever built from the approved plan (`PLAN.md` → New section archetypes), and
   only like this:

   - **From the locked tokens and the existing UI primitives.** No new colour, type step, spacing value,
     radius, easing or duration; no new font and no new icon set; the shared reveal wrapper, never a
     one-off. That is what keeps it reading as the same site.
   - **Its own Sanity block**, under the same contract as every existing one: fields are the slots and
     nothing else, a preview (title + subtitle + media), copy-budget validation from the measured copy
     (`.claude/rules/content-model.md`).
   - **Its own `data-band="<archetype>"`** on the root, so the check tools report findings against it.
   - **The landing page is not touched.** A new archetype is for the new pages; it never gets
     retro-fitted into the page the client approved.

   Nothing outside the approved list: an archetype you find you want mid-page means the page plan is
   wrong — ask once, and only build it once `PLAN.md` says so.
3. **Content:**
   - copy the client sent → into Sanity (and the mock fixture)
   - copy they have not sent → `<PendingText lines={n}>` with `n` from the band's copy budget
   - photo they have not sent → `<ImageSlot ratio="…" />`
   - a fact nobody has → `[[PENDING: what is needed]]`
   - never lorem, never invented prices, hours, ratings or legal text
4. **Channels:** a channel without its data stays hidden — no phone button without a number. **No
   inbox → no form:** with no existing email address the contact form is not built at all — no fields,
   no disabled form, no "opens soon" notice, no fake endpoint and no `/api/*` Worker. The contact page
   carries the channels that do work. An inbox arriving later is a small, separate job.
5. **Legal pages:** headings and structure only; the text is `[[PENDING]]` until the client or their
   lawyer supplies it. Never write privacy or terms copy.
6. **A11y as you go:** one `h1`, logical headings, real `alt`, keyboard path through any new
   interaction, visible focus, touch targets ≥ 44×44. Four that shipped broken once, so check each by
   hand (`code-conventions.md` → Page openings):
   - the page's **first section renders visible** in the static HTML — a page with no hero still has a
     first screen, and must not open blank and fade in. Reveals start at the second section.
   - any **horizontal rail** scrolls by keyboard (`tabindex="0"` + `role="region"` + `aria-label` on the
     container, or focusable items), not by swipe alone.
   - every control's **accessible name contains its visible text** — "Menu" in the label of the button
     that says Menu, never `aria-label="Open navigation"` over it.
   - a **snapped rail** has `scroll-padding-inline: var(--gutter)`, so the first card keeps the gutter.
7. **Prove it:** `npm run verify`, `npm run build:mock`,
   `node tools/check-site.mjs --serve out --pages <route>` — no BLOCKER. Open the screenshots and write
   one verdict line per width. Commit, add the page row to `STATE.md`.

Max 3 fix rounds or 45 minutes per page; then commit, write `needs review` with the reason in
`STATE.md`, and move on. A stuck page must not stop the site.

---

## Never

Several routes in one pass · raw px or hex in markup · new tokens, a new font or a second icon set · a
one-off reveal instead of the shared wrapper · redesigning the landing page · content fetched inside a
band component · a page shown without `check-site` output · copy invented to fill a slot · **a section
whose archetype is not in the approved plan — reused or new** (ask once instead) · a new archetype
shipped without its own Sanity block, preview and copy budget.

## Report per page (≤ 10 lines)

```
**Done:** <route> · sections: <archetype (reuse|new)> · round <n>
**Evidence:** verify ✓ · build:mock ✓ · check-site <route>: BLOCKER 0 · HIGH <n>
**390:** ok | off: <what>   **1440:** ok | off: <what>
**Open:** <[[PENDING]] items · empty ImageSlots on this page>
**Needs you:** nothing
**Next:** <next route> (or /test after the last page).
```
