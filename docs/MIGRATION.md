# Landing demo (Vercel) → CMS site (Cloudflare), in the same repo

The decision: **one repo per client**. `/new-project` builds the landing demo and deploys it to Vercel
at `<slug>.thrio.co`. When the client buys the full site, the CMS work continues in that same repo on a
branch, and production moves to Cloudflare. The client's history, tokens, copy and photos stay in one
place.

## The two hosts, side by side

| | `main` → Vercel | `cms` → Cloudflare |
|---|---|---|
| What it serves | the approved landing demo, with the countdown strip | the full site, content from Sanity |
| Lives until | `/publish` | from `/publish` onwards |
| Who deploys | Vercel on push to `main` (already set up by `/new-project`) | Workers Builds from the repo |
| Address | `<slug>.thrio.co` | the client's real domain |

Nothing about the Vercel project changes while you build. That is the point: the client keeps looking
at the thing they approved, and a half-finished CMS site is never visible to them.

## What actually changes in the repo

| Area | Landing | After the CMS run |
|---|---|---|
| Content | the repo's copy module (`content/` or `lib/`) | Sanity, read at build time; the same copy becomes the mock fixtures |
| Bands | hardcode their content | take typed props from the page's one GROQ query |
| Pages | Home (+ privacy, 404) | the full sitemap, `page.sections[]` driven |
| Metadata | per-file | `generateMetadata` from Sanity `seo` + `siteSettings.defaultSeo` |
| Sitemap | static | static routes **plus** published Sanity slugs |
| Countdown strip | present, 48 h offer | **removed** in phase C |
| Headers | whatever Vercel added | `public/_headers`, because a static export on Workers ignores `next.config` headers |
| Host config | `vercel` defaults | `wrangler.jsonc` with `assets.directory = "./out"` (+ the form Worker) |
| Images | `images.unoptimized` with pre-sized files | the same for `public/` photos, Sanity CDN loader for CMS images |

Tokens, fonts, motion and the band grammar do **not** change. If a CMS run wants to change them, the
plan is wrong.

## Order of operations at `/publish`

1. `/test` clean on the current commit, go-ahead row filled.
2. `git switch main`, `git merge --no-ff cms`. A person pushes.
3. Cloudflare preview URL first — check routes, a Sanity-driven page, sitemap, robots, 404, and that
   `_headers` arrives.
4. Domain records written into `PLAN.md` → Ops and handed to **Ken**. Nobody else touches DNS.
5. Sanity webhook → Workers Builds deploy hook. Test edit, measure the rebuild, tell the client the
   minutes.
6. The Vercel demo project is **left alone**. Retiring `<slug>.thrio.co` is Ken's call, after the real
   domain is live and smoke-tested. Deleting Vercel projects and domains is on the deny list for a
   reason: a demo link already sent to a client should not 404 the day the real site goes up.

## Two sites, one dataset?

No. One Sanity project per client. A shared dataset across clients means one editor invite exposes
everyone's content, and one bad GROQ change breaks every site.

## If the client already has a CMS elsewhere

Out of scope for this kit (`PLAN.md` → Out of scope). Migrating an existing CMS is its own project:
export, field mapping, redirects, and a cutover plan. Say so and quote it separately.
