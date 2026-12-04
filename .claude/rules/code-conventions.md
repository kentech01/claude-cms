# Code conventions

Read before writing anything under the repo's code root or in `studio/`. The landing page set the style — match it rather
than importing habits from elsewhere. Hard rule: **tokens only**, no raw px, hex, durations or easings
in markup.

## Frontend

- Server Components by default. `"use client"` only for interaction, hooks or browser APIs.
- Static export: no middleware, no proxy, no runtime server, no `headers()` in `next.config` —
  `public/_headers` instead.
- **Content comes from props.** A band component takes its content as typed props and renders them. It
  never imports the Sanity client, never fetches, never hardcodes copy. The page (a Server Component)
  queries once and passes down. This is what makes a band testable in mock mode.
- **Either layout, never a move.** Next.js supports the App Router at `src/app/` and at `app/` in the
  repo root. The landing repos `/new-project` builds use the root form, with `components/` and `lib/`
  beside it and the approved copy in `lib/`. **Follow the layout the repo already has** — never move a
  file into the code root or out of it, in phase A or later. A move rewrites every import in a repo the
  client has already approved, on the branch whose `main` is still serving the live page, before a
  single check has run; and in phase F it would leave a regression with two possible causes instead of
  one (rule A7). The check tools detect both (`tools/lib/paths.mjs` → `layout`).
- **`<code>/` is this kit's way of writing the code root.** It is `src/` in a repo that has `src/app/`,
  and *nothing at all* in a repo with `app/` at the root. So `<code>/sanity/queries.ts` means
  `src/sanity/queries.ts` in the first and `sanity/queries.ts` in the second — and `<code>/app/page.tsx`
  means `src/app/page.tsx` or `app/page.tsx`. Resolve it **once**, from what the repo already has, and
  write only that form. Creating the other one is the migration this rule forbids, done by accident:
  a repo that ends up with both `app/` and `src/app/` has two routers and builds the wrong one.
- Folders, under `<code>/`: `components/blocks/` (bands) · `components/ui/` ·
  `components/motion/` · `sanity/` (client, queries, mock). Copy lives wherever the repo keeps it —
  `content/` or `lib/`.
- Every band root keeps its `data-band="<archetype>"` (or the landing page's existing value) — the check
  tools use it to report findings per band.
- Images: explicit width/height or an aspect ratio, always (CLS). Sanity images through the CDN loader
  with a `sizes` that matches the slot. Alt from the content; decorative → `alt=""`.
- Menus: focus trap, `aria-expanded` / `aria-controls`, visible focus, Escape closes, focus returns to
  the toggle.
- Forms: client **and** Worker validation, `aria-live` status, labels, inline errors.

## Shared components — one of each, never a one-off variant

| Component | Contract |
|---|---|
| the landing page's reveal wrapper | renders **visible** in the static HTML, arms only below the fold after mount, does nothing when reduced motion is on. **Never wraps the first screen — on any page.** A page with no hero still has a first screen: its first section is the one that must not start hidden (see Page openings below) |
| `PendingText` | `<PendingText lines={n} as="h2">headline</PendingText>` → renders `[[PENDING: headline]]` in the slot's own typography with `min-height: calc(n * 1lh)`, so the layout does not shift when the real copy arrives. Never lorem |
| `ImageSlot` | `<ImageSlot ratio="4/3" />` → empty block, the slot's aspect ratio, token surface colour, `aria-hidden="true"`, `data-image-slot`. No icon, no text. Listed in the `[[PENDING]]` report |
| `AgeGate` | only when `PLAN.md` says the products are regulated. `role="dialog"`, `aria-modal`, focus trapped, remembers "yes" in `localStorage` inside try/catch (no cookie, so no banner). "No" shows the blocked text — never a redirect to another site. The page HTML stays crawlable underneath |

## Page openings, rails and controls

Four defects that shipped on the Villa Bora run, each from a rule that only ever got applied to the
landing page. They are **page** rules, not hero rules.

- **The first screen is never hidden, hero or not.** "Never wraps the first screen" is about the first
  screen, and a page without a hero has one too. A page whose first section is a plain band must render
  that band **visible in the static HTML** — no `opacity: 0`, no reveal wrapper, no fade-in on mount.
  A page that opens blank and fades in reads as broken, breaks LCP, and shows nothing at all when the
  script fails. Arm reveals from the **second** section down.
- **A horizontally scrolling list is reachable by keyboard.** A gallery or card rail that only responds
  to a swipe or a drag is unusable without a pointer. The scroll container takes `tabindex="0"` with an
  accessible name (`role="region"` + `aria-label`), so arrow keys scroll it; or every item is focusable
  and `scroll-snap` follows focus. Check it with the keyboard alone — axe cannot see this.
- **A control's accessible name contains its visible label.** A button that reads "Menu" must have
  "Menu" in its accessible name — so `aria-label="Menu"`, or no `aria-label` at all and let the text
  name it. An `aria-label="Open navigation"` over visible text "Menu" leaves speech users asking for a
  control nobody can see (WCAG 2.5.3 Label in Name). Same for "Book", "Call", "Close".
- **A snapped rail gets `scroll-padding-inline-start`.** Cards that snap flush to the left edge with no
  scroll padding clip against the viewport and lose the page gutter. Set
  `scroll-padding-inline: var(--gutter)` (the token, never a px) on the scroll container so the first
  and last card keep the same gutter as everything else.

## Languages (static export)

- Main language at `/`, others under `/<code>/`. One root layout per language through route groups
  (`app/(sq)/layout.tsx` with `<html lang="sq">`, `app/(en)/en/layout.tsx` with `<html lang="en">`).
  No runtime language detection — there is no server.
- `hreflang` alternates for every page pair plus `x-default` → the main language. The sitemap lists
  every language URL. The language switch links to the **same page** in the other language, not home.
- 404 with several root layouts: confirm `out/404.html` exists after the first build. If it does not,
  log it in `PLAN.md` → Decisions and use a per-language `not-found` in each root layout.

## Sanity code

- Schemas in `studio/schemaTypes/`, one file per type, exported from an index. No schema logic in the
  site.
- Editorial content only. Tokens, layout, nav structure and secrets stay in code
  (`content-model.md`).
- Regenerate types after every schema change, in the same commit.

## Commits

One commit per phase or per page, message in the imperative (`Wire hero band to Sanity`). Commit after
every phase so anything can be undone. **Never push** — the coordinator pushes.
