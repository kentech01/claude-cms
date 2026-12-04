# SEO (launch)

Launch SEO for this stack. Ongoing content and link marketing is out of scope unless the user asks.

## Hard locks

| Lock | Rule |
|---|---|
| Metadata | Every public route gets `generateMetadata` fed from Sanity `seo`, falling back to `siteSettings.defaultSeo`. Never a hardcoded title in a component |
| Crawl | `<code>/app/sitemap.ts` + `<code>/app/robots.ts`. Production `metadataBase` = the live host — until the domain is supplied at `/publish`, the existing Vercel host, noted as deferred in `PLAN.md` |
| Canonical | Absolute canonical per indexable page |
| Studio | Standalone at `<slug>.sanity.studio` — never mounted under the site, never indexed |
| Schema | JSON-LD only (`application/ld+json`). Never Microdata or RDFa |
| NAP | Footer, contact page and LocalBusiness schema all read `siteSettings` — one source |
| Images | Meaningful `alt` from Sanity (the field is required); decorative → empty alt |
| Headings | Exactly one `h1` per page, logical `h2`+, never skipped for styling |

## Required JSON-LD

- **Organization** or **LocalBusiness** (when there is a real address or service area)
- **WebSite** — `SearchAction` only if the site actually has search
- **BreadcrumbList** on nested routes

Do not add `FAQPage` (restricted) or `HowTo` (deprecated) on a commercial site.

## Sitemap with Sanity

`sitemap.ts` must list **static routes + every published Sanity slug**, generated at build time. A page
the editor creates and publishes has to appear in the sitemap after the rebuild — if it does not, the
CMS is only half wired. `/test` checks this.

`noIndex` on a Sanity document is honoured: excluded from the sitemap **and** `robots: noindex` in its
metadata. Both, or neither works.

## Fields

Title ≤ ~60 characters with intent · description ≤ ~155 · unique per indexable URL. Multi-language →
`hreflang` and matching sitemap locales.

## Audit (part of `/test`)

Home + each key route + one collection item. Each of these missing on a public host is a BLOCKER:

- sitemap lists indexable URLs only · robots allows the public site · canonical absolute · no accidental
  `noindex` · the Studio is not indexed
- unique title and description per URL · one `h1` · primary CTA linked · real `alt`
- OG title, description and image resolve · JSON-LD valid · NAP matches `siteSettings`
- `metadataBase` = production host (or noted as deferred in `PLAN.md`)

## Never

Ship without sitemap and robots on a public host · duplicate titles across routes · keyword stuffing or
near-duplicate location pages · invent slogans or SEO copy that breaks the copy lock — flag the gap as
`[[PENDING]]` instead · recommend FID (use INP with LCP and CLS).
