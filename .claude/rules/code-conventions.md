# Code conventions

Read before writing anything in `src/` or `studio/`. The landing page set the style — match it rather
than importing habits from elsewhere. Hard rule: **tokens only**, no raw px, hex, durations or easings
in markup.

## Frontend

- Server Components by default. `"use client"` only for interaction, hooks or browser APIs.
- Static export: no middleware, no proxy, no runtime server, no `headers()` in `next.config` —
  `public/_headers` instead.
- **Content comes from props.** A band component takes its content as typed props and renders them. It
  never imports the Sanity client, never fetches, never hardcodes copy. The page (a Server Component)
  queries once and passes down. This is what makes a band testable in mock mode.
- Folders: `src/components/blocks/` (bands) · `src/components/ui/` · `src/components/motion/` ·
  `src/sanity/` (client, queries, mock).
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
| the landing page's reveal wrapper | renders **visible** in the static HTML, arms only below the fold after mount, does nothing when reduced motion is on. Never wraps the first screen |
| `PendingText` | `<PendingText lines={n} as="h2">headline</PendingText>` → renders `[[PENDING: headline]]` in the slot's own typography with `min-height: calc(n * 1lh)`, so the layout does not shift when the real copy arrives. Never lorem |
| `ImageSlot` | `<ImageSlot ratio="4/3" />` → empty block, the slot's aspect ratio, token surface colour, `aria-hidden="true"`, `data-image-slot`. No icon, no text. Listed in the `[[PENDING]]` report |
| `AgeGate` | only when `PLAN.md` says the products are regulated. `role="dialog"`, `aria-modal`, focus trapped, remembers "yes" in `localStorage` inside try/catch (no cookie, so no banner). "No" shows the blocked text — never a redirect to another site. The page HTML stays crawlable underneath |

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
