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
`.claude/rules/content-model.md`. **The design is already decided.** No new tokens, no new spacing
scale, no new motion grammar — reuse what the landing page has. If something seems to need a new
pattern, the page plan is wrong; ask once.

---

## Part 1 — Wire the existing bands (phase F)

Band by band, in page order. One band per pass.

1. **Read the component** as it is. Note every piece of content it hardcodes or imports from
   `src/content`.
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

1. **Read the plan row**: route, the archetype per section, the visitor action.
2. **Compose from existing bands only.** A services page is the feature strip + a CTA band + the contact
   band, restyled by content, not by new CSS. Reusing a band with different content is the point of
   the block model.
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
   interaction, visible focus, touch targets ≥ 44×44.
7. **Prove it:** `npm run verify`, `npm run build:mock`,
   `node tools/check-site.mjs --serve out --pages <route>` — no BLOCKER. Open the screenshots and write
   one verdict line per width. Commit, add the page row to `STATE.md`.

Max 3 fix rounds or 45 minutes per page; then commit, write `needs review` with the reason in
`STATE.md`, and move on. A stuck page must not stop the site.

---

## Never

Several routes in one pass · raw px or hex in markup · new tokens · a one-off reveal instead of the
shared wrapper · content fetched inside a band component · a page shown without `check-site` output ·
copy invented to fill a slot · a section added that is not in the plan (ask once instead).

## Report per page (≤ 10 lines)

```
**Done:** <route> · bands: <archetypes> · round <n>
**Evidence:** verify ✓ · build:mock ✓ · check-site <route>: BLOCKER 0 · HIGH <n>
**390:** ok | off: <what>   **1440:** ok | off: <what>
**Open:** <[[PENDING]] items · empty ImageSlots on this page>
**Needs you:** nothing
**Next:** <next route> (or /test after the last page).
```
