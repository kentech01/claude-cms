---
name: cms-new-pages
description: >-
  Builds the new pages of a CMS site in /start-implement phase G — one page per
  pass from the approved plan, reusing the landing page's archetypes within the
  reuse cap, giving every page at least one section archetype of its own, and
  writing that page's own copy with PendingText, ImageSlot and [[PENDING]] for
  anything the client has not sent. Use after the existing bands are wired.
---

# CMS new pages

Rules: `.claude/rules/page-copy.md`, `.claude/rules/code-conventions.md`,
`.claude/rules/content-model.md`. **The design is already decided.** Tokens, fonts, the icon set and
the shared reveal/motion grammar are locked, and the landing page itself is never redesigned **or
rewritten**. Every other page gets **its own sections and its own words**, built from those locked
parts and only from the approved plan.

One page per pass, in `PLAN.md` sitemap order.

1. **Read the plan row**: route, the archetype per section (each marked *reuse* or *new*), the visitor
   action.
2. **Every page carries at least one archetype that is new to it (D2).** Reuse still does most of the
   work — a services page may well be the feature strip + a CTA band + the contact band, restyled by
   content and not by new CSS — but a page assembled **only** from landing archetypes is not
   acceptable. At least one of its sections is designed for *that page's job*: a service detail list, a
   step/process row, a pricing table, an FAQ accordion, a team grid, an hours/location block.

   **Reuse is capped (D2c):** a landing archetype may appear on at most **3 pages besides the landing**.
   `PLAN.md` → Archetype use lists each archetype with the pages that use it, and `npm run cms:state`
   reads the same count off the Sitemap and holds the model stage while one is over. Over the cap means
   a page is wearing a section that was never meant for it — that page needs one of its own.

   A new archetype is only ever built from the approved plan (`PLAN.md` → New section archetypes), and
   only like this:

   - **From the locked tokens and the existing UI primitives.** No new colour, type step, spacing value,
     radius, easing or duration; no new font and no new icon set; the shared reveal wrapper, never a
     one-off. That is what keeps it reading as the same site.
   - **Its own Sanity block**, under the same contract as every existing one: fields are the slots and
     nothing else, a preview (title + subtitle + media), copy-budget validation from the measured copy
     (`.claude/rules/content-model.md`).
   - **Its own `data-band="<archetype>"`** on the root, so the check tools report findings against it —
     and **the landing page is not touched**: a new archetype is never retro-fitted into the page the
     client approved.

   Nothing outside the approved list: an archetype you find you want mid-page means the page plan is
   wrong — ask once, and only build it once `PLAN.md` says so.
3. **Content — by slot, no question asked.** Read `.claude/rules/page-copy.md` first. Which slot it is
   decides where the words come from, and the two rules below do different jobs: one stops every page
   reading like the landing page, the other stops anything being invented.

   - **Headings, subheadings and section descriptions → written new, for this page's job** (C9c):
     About the company's story, Services each service, Contact how to reach them. In the landing page's
     language and voice, inside the archetype's copy budget. These are never lifted from the landing
     page — a page wearing its headings is the copy half of wearing its sections.
   - **An intro or lead → a sentence from the approved landing copy, word for word** (C9a). The client
     approved those words, so reusing one invents nothing: lift whole sentences from `content/` or
     `lib/` — never paraphrased, never two halves stitched into a claim they never made, never one
     whose facts do not hold on this page. Log each reuse in `PLAN.md` → Decisions and in the client
     message, to confirm later. It must read as if written for the page, or `PendingText` is better.
   - copy the client sent → into Sanity (and the mock fixture)
   - copy they have not sent and no landing sentence covers → `<PendingText lines={n}>` with `n` from
     the band's copy budget
   - photo they have not sent → `<ImageSlot ratio="…" />`
   - **a company fact comes from the landing copy, or from what the user supplied in this run (a
     client brief in the repo, or their own message), and nowhere else**
     (C13) — never an invented price, guarantee, certification, award, team name, client name, year
     founded or headcount. Missing → `[[PENDING: what is needed]]` plus a row in `PLAN.md` → Content
     checklist.
   - never lorem, never invented prices, hours, ratings or legal text
4. **Channels:** a channel without its data stays hidden — no phone button without a number. **No
   inbox → no form:** with no existing email address the contact form is not built at all — no fields,
   no disabled form, no "opens soon" notice, no fake endpoint and no `/api/*` Worker. The contact page
   carries the channels that do work. An inbox arriving later is a small, separate job.
5. **Legal pages:** headings and structure only; the text is `[[PENDING]]` until the client or their
   lawyer supplies it. Never write privacy or terms copy.
6. **A11y as you go:** one `h1`, logical headings, real `alt`, keyboard path through any new
   interaction, visible focus, touch targets ≥ 44×44. Then the four that shipped broken once — the
   rules and the reasons are in `code-conventions.md` → Page openings, rails and controls, and each
   needs checking **by hand** on every page: the page's first section renders visible (no blank
   fade-in on a page with no hero) · a horizontal rail scrolls by keyboard · a control's accessible
   name contains its visible text · a snapped rail has `scroll-padding-inline: var(--gutter)`.
7. **Prove it:** `npm run verify`, `npm run build:mock`,
   `node tools/check-site.mjs --serve out --pages <route>` — no BLOCKER. Open the screenshots and write
   one verdict line per width. Commit, add the page row to `STATE.md`.

Max 3 fix rounds or 45 minutes per page, then commit, write `needs review` with the reason in
`STATE.md` and move on (E3) — a stuck page must not stop the site.

## Never

Several routes in one pass · raw px or hex in markup · new tokens, a new font or a second icon set · a
one-off reveal instead of the shared wrapper · redesigning **or rewriting** the landing page, including
moving its sentences onto another page · content fetched inside a band component · a page shown without
`check-site` output · **a section whose archetype is not in the approved plan** (ask once instead) · a
new archetype without its own Sanity block, preview and copy budget · **a page built only from landing
archetypes**, or an archetype past the reuse cap · **a heading lifted from the landing page** · a
landing sentence **paraphrased** · **a company fact invented** rather than taken from the landing copy
or the intake message.

## Report per page (≤ 10 lines)

```
**Done:** <route> · sections: <archetype (reuse|new)> · copy: <new headings written|from Sanity> · round <n>
**Evidence:** verify ✓ · build:mock ✓ · check-site <route>: BLOCKER 0 · HIGH <n>
**390:** ok | off: <what>   **1440:** ok | off: <what>
**Open:** <[[PENDING]] items · empty ImageSlots on this page>
**Needs you:** nothing
**Next:** <next route> (or /test after the last page).
```
