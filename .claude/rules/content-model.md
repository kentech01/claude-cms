# Content model (Sanity)

The whole point of the CMS: the client changes **words, pictures and the order of sections** — never
layout, tokens, navigation structure or anything secret. If an editor can break the design, the model
is wrong.

## What lives where

| In Sanity (editable) | In code (locked) |
|---|---|
| headings, body copy, CTA labels and targets | layout, grid, spacing, tokens |
| images + required alt text | which block renders which archetype |
| section order within a page | motion, reveals, sticky behaviour |
| page slug, SEO title/description/OG image | routes that are not page-driven (404, privacy shell) |
| `siteSettings`: name, NAP, channels, nav labels, default SEO | nav structure, URL scheme, secrets |

## Shape

```
siteSettings  (singleton)   name · NAP · phone · whatsapp · email · socials · nav labels · defaultSeo
page                        title · slug · seo · sections[]
sections[]                  one block type per archetype: the landing page's bands + the new ones PLAN.md approved
<collection>                only if PLAN.md asks for one (news · projects · menu · team)
seo  (object, shared)       title · description · ogImage · noIndex
```

**One block per archetype, not per section instance.** The landing page's hero, feature strip, gallery,
testimonial row, CTA band and contact band become `heroBlock`, `featureStripBlock`, `galleryBlock`,
`testimonialsBlock`, `ctaBlock`, `contactBlock`. Each block's fields are exactly the slots that
archetype has — heading, body, media, CTA — and nothing else. Every block gets a **preview** (title +
subtitle + media) so the editor can tell sections apart in the list.

**The archetype list is the landing page's bands plus the new archetypes `PLAN.md` → New section
archetypes approved.** A new one is simply one more block under this same contract — slots only, a
preview, copy-budget validation — with its component built from the locked tokens and the existing UI
primitives. Not in that approved list → no block, no section.

Copy budgets from the landing page become validation hints: `Rule.max(<n>)` with a description like
"fits on one line at 390px". That is how you stop a 120-character headline from breaking the hero. A new
archetype gets a budget the same way — measured from the landing page's equivalent slot — so the copy
written for a new page is validated exactly like the approved copy (`.claude/rules/page-copy.md`).

Image fields: `hotspot: true`, and `alt` **required** (`seo.md` and axe both depend on it).

## Confirm before coding

No schema file is written before phase D has settled the model — its **defaults count as settled**, so
nothing waits for an answer. A model changed *after content exists* means a migration: expensive, and
the client loses work. Before that, a correction is cheap.

## Reading it

- `<code>/sanity/client.ts` — `next-sanity` client, `useCdn: true`, read at **build time** only.
- `<code>/sanity/queries.ts` — **one** GROQ module. Every query lives here, none inline in a component.
- After any schema change: `npm run studio:validate` then `npm run studio:typegen`. Untyped GROQ
  results are a BLOCKER — they are how a renamed field becomes a blank page in production.
- A public dataset needs no token in the site. Never put a token in the site.

## Mock mode — the site builds with no cloud project

`CONTENT_SOURCE=mock` makes `<code>/sanity/` read typed fixtures from `<code>/sanity/mock/*.json` instead of
the API. The fixtures have **the same shape as the GROQ results** and are seeded from the landing page's
approved copy — that is what makes `/test` work on any machine, offline, with no client account. Keep
them in step: a GROQ change means a fixture change, in the same commit. `/test` builds both ways.

The Studio **UI** always needs a hosted dataset (Sanity has no offline Studio). For UI work use the
**shared Thrio test project** (`tools/thrio.json`, rule B15), never a client's real one.

## Publish → rebuild

Publishing in Sanity calls a Cloudflare **Workers Builds deploy hook**, which rebuilds the site
(`stack.md`; `publish-cloudflare` creates it). That URL is a **secret** and lives only in the webhook
settings (B6). Tell the client the rebuild time in minutes — editors need to know their change is not
instant.

## Access and seed

- Editors invited by email. CORS origins only where a browser actually queries Sanity.
- Seed from approved copy (`studio/scripts/seed.ts`); the same data feeds the mock fixtures.
  **No lorem in Sanity** — an editor seeing lorem assumes the site is unfinished.
- Forms never write into Sanity.

## Done when

Every block has a preview · the site builds with `build:mock` **and** against the test project ·
typegen is clean · an editor can create a page, reorder sections, publish and see it live after the
rebuild · `docs/editor-guide.md` is delivered.
