---
name: cms-pages
description: >-
  Rewires the landing page's existing band components in /start-implement phase F
  so each takes its content from Sanity as typed props, with one GROQ module, a
  _type → component registry, metadata from the seo object and the Sanity slugs in
  the sitemap. Use after the Studio and schema exist, before the new pages.
---

# CMS pages — wire the existing bands (phase F)

Rules: `.claude/rules/code-conventions.md`, `.claude/rules/seo.md`,
`.claude/rules/content-model.md`. **The design is already decided**, and this phase changes none of it:
every band must render exactly as it does now, reading its content from Sanity instead of from the
repo. The landing page is never redesigned or rewritten. Building the *new* pages is `cms-new-pages`.

Band by band, in page order. One band per pass.

1. **Read the component** as it is. Note every piece of content it hardcodes or imports from the
   repo's copy module (`content/` or `lib/`).
2. **Give it typed props** matching its Sanity block — it stops importing content, never imports the
   Sanity client and never fetches.
3. **Page-level query.** The route's Server Component calls one query from `<code>/sanity/queries.ts`,
   maps `sections[]` to components through a single `_type → component` registry, and passes props.
   Unknown `_type` renders nothing and logs once in development — never a crash, never a raw dump.
4. **Metadata and sitemap** (`seo.md`). `generateMetadata` from the document's `seo`, falling back to
   `siteSettings.defaultSeo`: `metadataBase`, canonical, OG, nothing hardcoded in a component.
   `sitemap.ts` gains the published Sanity slugs; `noIndex` documents are excluded.
5. **Prove it:** `npm run verify`, then `npm run build:mock`, then
   `node tools/check-site.mjs --serve out --pages <route>` — no BLOCKER. Commit.

A band that renders identically before and after the rewire is a correct rewire. If it moved, the props
lost something — fix that, do not adjust the CSS.

## Never

Raw px or hex in markup · new tokens, a new font or a second icon set · a one-off reveal instead of the
shared wrapper · redesigning **or rewriting** the landing page · content fetched inside a band
component · a query written inline instead of in the one GROQ module · a band shown without
`check-site` output · a GROQ change without its mock-fixture change in the same commit (D6).

## Report (≤ 10 lines)

```
**Done:** <n> bands wired · <n> routes query Sanity · registry: <n> _type → component
**Evidence:** verify ✓ · build:mock ✓ · check-site <routes>: BLOCKER 0 · HIGH <n>
**Unchanged:** every band renders as before (<what you compared>)
**Open:** <anything a band lost in the rewire>
**Needs you:** nothing
**Next:** build the new pages (phase G, `cms-new-pages`).
```
