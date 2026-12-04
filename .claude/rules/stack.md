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

**Advisories: patch first, accept only what has no patch.** Never a question, never a judgement call:

1. `npm audit --json` → for every high/critical with **`fixAvailable`**, add an exact-version
   `overrides` entry in `package.json` (`"overrides": { "<pkg>": "<x.y.z>" }`), `npm install`, then
   `npm run verify`. Stay inside the same major: a fix that needs a major bump of `sanity` or `next` is
   a decision for a person, so treat it as having no patch.
2. Verify breaks → drop that override, and treat the advisory as having no patch.
3. **Only what is left** is accepted in writing: an entry in `security-advisories.json` with what it
   covers, `why`, `accepted_by` and a `review_by` date, plus the same decision in `PLAN.md` →
   Decisions. Defaults, written without asking: `accepted_by` the Thrio coordinator who owns the
   security floor, `review_by` 90 days out. `preship --audit` then counts it as an accepted WARN; no
   review date, or a past one, and it is a HIGH again.

The 11 highs that arrive as a peer dependency of `sanity` are the case for step 3 — nothing to patch
inside the major. Ask only when a patch exists but taking it needs a major bump.

**No server.** Publishing in Sanity triggers a **Workers Builds deploy hook**, which rebuilds the
static site. That is the whole revalidation story.

**OpenNext is off** unless `PLAN.md` → Decisions logs a real server need — draft preview, auth or
per-request data. It brings a server, a bigger attack surface and more advisories; a brochure site with
a CMS does not need one. Choosing it is a decision a person makes, written down with the reason.

**Version floor:** `next` and the React Server Components packages meet `tools/security-floor.json`
(checked at phase B and at `/publish`). Exact versions in `package.json`, lockfile committed, `npm ci`
clean on a fresh copy.

**Package scripts.** `cms.mjs install` puts them in `package.json` — read it rather than remembering
them: `dev` · `build` · `lint` · `typecheck` · `verify` · `build:mock` · `studio:validate` ·
`studio:typegen` · `cms:state` · `serve:out` (`out/` at `http://127.0.0.1:4321/` until Ctrl-C, for a
person to click through). Multi-step work lives **inside** a script, so every call stays one plain
command: `verify` chains lint, typecheck and build itself.

**`studio/package.json` defines its own** `dev` · `build` · `validate` · `typegen`, because
`npm --prefix studio exec sanity -- …` runs the CLI with the *repo root* as its working directory and
fails with `ProjectRootNotFoundError`; a script inside `studio/package.json` runs in `studio/`. Its
`typegen` runs `sanity schema extract --enforce-required-fields --force` **before**
`sanity typegen generate`, which reads `schema.json`.

Never a script that deploys, pushes, or deletes — `preship.mjs` flags those. Deploying is `/publish`.
