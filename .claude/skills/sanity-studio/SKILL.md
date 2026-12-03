---
name: sanity-studio
description: >-
  Builds the standalone Sanity Studio for a CMS site — schema types from the
  confirmed content model (one block per band archetype, siteSettings, shared seo,
  optional collections), block previews, copy-budget validation, typegen, the seed
  script, and the typed mock fixtures that let the whole site build with no cloud
  project. Use in /start-implement phase E, after the content model is confirmed.
---

# Sanity Studio

Gate: `PLAN.md` status is ✅ Confirmed and the content model table is filled. Rules:
`.claude/rules/content-model.md`, `.claude/rules/stack.md`. Check current Sanity docs through
Context7 or the Sanity MCP — never scaffold from memory.

## 1 · Studio in `studio/`

Standalone, in the repo, deployed separately to `<slug>.sanity.studio`. **Never mounted under the
site's `app/`** — it would ship an editor to every visitor and need indexing rules.

- Dataset `production`, public read.
- Its own `package.json` with a pinned `sanity` version. Always `npm --prefix studio exec sanity -- …`,
  never a bare `npx sanity` (that resolves an unpinned version).
- Create the real cloud project **only after** the model is confirmed. Everything up to that point works
  in mock mode.

## 2 · Schema types

One file per type in `studio/schemaTypes/`, exported from an index.

```
siteSettings   singleton: name · NAP · phone · whatsapp · email · socials · nav labels · defaultSeo
page           title · slug (required, unique) · seo · sections[]
seo            object: title · description · ogImage · noIndex
<block>Block   one per band archetype from the inventory — fields are that archetype's slots
<collection>   only if PLAN.md asks: title · slug · seo · body · media · date
```

For every block:

- **Fields are the slots, nothing more.** A hero has heading, subline, CTA label, CTA target, media.
  It does not have a colour, a padding or an alignment field — those are design, and design is locked.
- **A preview.** `preview: { select: { title, subtitle, media } }`. Without it the editor sees a list of
  identical "Object" rows and cannot reorder anything.
- **Copy budgets as validation.** From the landing page's measured copy:
  `validation: (Rule) => Rule.max(64).warning("fits on one line at 390px")`. Required fields only
  where an empty value would break the layout.
- **Images:** `options: { hotspot: true }` and an `alt` field with `Rule.required()`.
- `icon` and a readable `title` per block, so the "add section" menu reads like the site.

## 3 · Types and validation

One plain command each:

- `npm run studio:validate` → schema valid.
- `npm run studio:typegen` → `sanity schema extract` + `typegen generate`. The generated types are
  committed. An untyped GROQ result is a BLOCKER: it is how a renamed field becomes a blank section in
  production instead of a build error.

## 4 · Mock fixtures — the site must build with no cloud project

`src/sanity/mock/*.json`, one file per query, **same shape as the GROQ result**, seeded from the landing
page's approved copy (`src/content/*.ts`) and its existing images.

`CONTENT_SOURCE=mock` makes `src/sanity/` read these instead of calling the API, so
`npm run build:mock` renders every page on any machine, offline, with no client account. This is what
`/test` runs on.

Keep them in step: a GROQ change and its fixture change go in the **same commit**. Drift here is the
one failure mode that passes every local check and breaks production.

## 5 · Seed script

`studio/scripts/seed.ts` writes the same approved copy into the dataset, so the client's first login
shows their real site, not an empty list. It reads its write token from the environment at run time and
never logs it. **No lorem in Sanity** — an editor who sees lorem assumes the site is unfinished.

## 6 · UI check

The Studio UI needs a hosted dataset (Sanity has no offline Studio). Use the **free test project** for
UI work — never a client's real one. Check: every block appears in "add section" with a readable name,
previews show real titles, sections drag to reorder, a required field blocks publish with a clear
message.

## Report (≤ 10 lines)

```
**Done:** studio/ · <n> block types · <n> document types · dataset production
**Evidence:** studio:validate ✓ · studio:typegen ✓ · build:mock ✓ (<n> routes)
**Blocks:** <name → slots, one line each>
**Mock:** src/sanity/mock/<files> seeded from src/content
**Needs you:** nothing
**Next:** wire the existing bands to Sanity (phase F).
```
