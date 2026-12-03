# Stack (do not substitute)

One stack, no layers, no alternatives. The landing page already uses most of it; the CMS run adds
Sanity and moves hosting to Cloudflare.

| Part | Choice |
|---|---|
| Framework | Next.js App Router + TypeScript, `output: "export"` → `out/` |
| Content | **Sanity**, read with `next-sanity` **at build time**; standalone Studio in `studio/` → `<slug>.sanity.studio` |
| Styles | Tailwind CSS v4 `@theme` — tokens come from the landing page and are **locked** |
| Host | **Cloudflare** Workers static assets (`out/`) + one small Worker for `/api/*` when there is a form |
| Repo | GitHub, shared **Thrio** account, branch `cms` until publish |
| Images | Sanity CDN loader for CMS images; client photos already in `public/` stay as pre-sized WebP; never `dangerouslyAllowSVG` |
| Fonts | `next/font`, max 2 families — the landing page's choice stands |
| Motion | whatever the landing page already uses; one shared reveal component, never a one-off |
| Icons | one set (the landing page's) |
| Forms | Only when there is an inbox. Then a Worker: honeypot → time-trap → Turnstile → `zod` → Cloudflare `send_email` binding. **No inbox → no form and no Worker** |
| Analytics | Cloudflare Web Analytics (cookieless) |

**Always OK:** `next-sanity`, `@sanity/image-url`, `clsx`, `tailwind-merge`,
`class-variance-authority`, `eslint`, `eslint-config-next`, `zod`, plus whatever the landing repo
already depends on. Anything else → ask. (`npm run lint` needs the two eslint packages and the form
rules need `zod` — the kit must not stop a run to ask for its own requirements.)

**An advisory nobody can fix** — 11 highs arrive as a peer dependency of `sanity` — is **accepted in
writing**, not ignored: an entry in `security-advisories.json` with what it covers, `why`,
`accepted_by` and a `review_by` date, plus the same decision in `PLAN.md` → Decisions. `preship
--audit` then counts it as an accepted WARN. No review date, or a past one, and it is a HIGH again.

**No server.** Publishing in Sanity triggers a **Workers Builds deploy hook**, which rebuilds the
static site. That is the whole revalidation story.

**OpenNext is off** unless `PLAN.md` → Decisions logs a real server need — draft preview, auth or
per-request data. It brings a server, a bigger attack surface and more advisories; a brochure site with
a CMS does not need one. Choosing it is a decision a person makes, written down with the reason.

**Version floor:** `next` and the React Server Components packages must meet
`tools/security-floor.json`. Check at `/start-implement` phase B and again at `/publish`. Exact versions
in `package.json`, lockfile committed, `npm ci` clean on a fresh copy.

**Package scripts** the kit expects in the client repo (so every call stays one plain command):

| Script | Runs |
|---|---|
| `dev` · `build` · `lint` | the Next.js defaults |
| `typecheck` | `tsc --noEmit` |
| `verify` | `npm run lint && npm run typecheck && npm run build` *(chained inside the script, never in a call)* |
| `build:mock` | `CONTENT_SOURCE=mock next build` |
| `studio:validate` | `npm --prefix studio run validate` |
| `studio:typegen` | `npm --prefix studio run typegen` |
| `cms:state` | `node tools/state.mjs` |
| `serve:out` | `node tools/serve-out.mjs` — `out/` at `http://127.0.0.1:4321/` for a person to click through, until Ctrl-C |

**`studio/package.json` defines its own scripts**, because `npm --prefix studio exec sanity -- …` runs
the CLI with the *repo root* as its working directory and it fails with `ProjectRootNotFoundError`. A
script inside `studio/package.json` runs in `studio/`:

| In `studio/package.json` | Runs |
|---|---|
| `dev` · `build` | `sanity dev` · `sanity build` |
| `validate` | `sanity schema validate` |
| `typegen` | `sanity schema extract --enforce-required-fields --force && sanity typegen generate` *(the extract must come first — `typegen generate` reads `schema.json`)* |

Never a script that deploys, pushes, or deletes — `preship.mjs` flags those. Deploying is `/publish`.
