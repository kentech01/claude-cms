# Stack (do not substitute)

One stack, no layers, no alternatives. Identical to the landing-page flow's — a from-scratch build
changes who decides the design, not what it is built with.

| Part | Choice |
|---|---|
| Framework | Next.js App Router + TypeScript, `output: "export"` → `out/` |
| Content | **Sanity**, read with `next-sanity` **at build time**; standalone Studio in `studio/` → `<slug>.sanity.studio` |
| Styles | Tailwind CSS v4 `@theme` — tokens come from `DESIGN.md` and are **locked** by the Phase 1 approval |
| Host | **Cloudflare** Workers static assets (`out/`) + one small Worker for `/api/*` when there is a form |
| Repo | GitHub, shared **Thrio** account. `main` holds the scaffold; the site is built on branch `cms` until `/publish` |
| Images | Sanity CDN loader for CMS images; the client's photos go in `public/` as pre-sized WebP; never `dangerouslyAllowSVG` |
| Fonts | `next/font`, max 2 families — `DESIGN.md`'s choice stands |
| Motion | one easing family and one shared reveal component, per `.claude/rules/design-system.md`; never a one-off |
| Icons | one set, chosen at Phase 1 and recorded in `DESIGN.md` |
| Forms | Only when there is an inbox. Then a Worker: honeypot → time-trap → Turnstile → `zod` → Cloudflare `send_email` binding. **No inbox → no form and no Worker** |
| Analytics | Cloudflare Web Analytics (cookieless) |

**Always OK:** `next`, `react`, `react-dom`, `tailwindcss`, `next-sanity`, `@sanity/image-url`,
`clsx`, `tailwind-merge`, `class-variance-authority`, `eslint`, `eslint-config-next`, `zod`, `sanity`
and the Studio's own dependencies. Anything else → ask. (`npm run lint` needs the two eslint packages
and the form rules need `zod` — the kit must not stop a run to ask for its own requirements.)

## The Sanity organisation — every project, every time

**Client projects are created under organisation `okvwvvxjr`** (Thrio):
`https://www.sanity.io/organizations/okvwvvxjr`. Confirm it with `sanity organizations list`. The id is
recorded in `templates/env.example` as `SANITY_ORGANIZATION_ID` and repeated in the Studio setup steps,
so a project is never created outside it. A project created elsewhere cannot be seen or maintained by
the team that supports the site, and moving it afterwards is a support request.

Creation goes through the CLI or the web page only, by a person:

```sh
sanity init --organization okvwvvxjr --project <slug> --dataset production -y
```

or sanity.io/manage → New project, organisation **Thrio** (`okvwvvxjr`).

**Never the Sanity MCP `create_project` tool.** It returns the read token **and** the write token in
its reply, which puts both into the session transcript the moment it runs. Nothing takes that back: the
transcript is stored, and a token in it is exposed whether or not anyone copies it out. The site never
needs a write token at all — it reads a public dataset at build time — so the exposure buys nothing.
`create_project` also takes no organisation argument, which is the second reason not to use it.

The **user signs in themselves** (`sanity login`) and puts the write token in `.env.local` themselves.
You never type a password, a token or a one-time code, and you never create an account. Record the
project **ID**, the dataset and the organisation id in `PLAN.md` → Ops — none of those is a secret —
and keep every token out of the repo, the chat and `.mcp.json`.

The `/test` editor path has to work against a project created this way. If it does not, the project was
created some other way: say so rather than working around it.

## Advisories: patch first, accept only what has no patch

Never a question, never a judgement call:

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

The highs that arrive as a peer dependency of `sanity` are the case for step 3 — nothing to patch
inside the major. Ask only when a patch exists but taking it needs a major bump.

**No server.** Publishing in Sanity triggers a **Workers Builds deploy hook**, which rebuilds the
static site. That is the whole revalidation story.

**OpenNext is off** unless `PLAN.md` → Decisions logs a real server need — draft preview, auth or
per-request data. It brings a server, a bigger attack surface and more advisories; a brochure site with
a CMS does not need one. Choosing it is a decision a person makes, written down with the reason.

**Version floor:** `next` and the React Server Components packages meet `tools/security-floor.json`
(checked when the app is scaffolded and again at `/publish`). Exact versions in `package.json`,
lockfile committed, `npm ci` clean on a fresh copy.

**Package scripts.** `cms.mjs install` puts them in `package.json` — read it rather than remembering
them: `dev` · `build` · `lint` · `typecheck` · `verify` · `build:mock` · `studio:validate` ·
`studio:typegen` · `cms:state` · `serve:out`. Multi-step work lives **inside** a script, so every call
stays one plain command: `verify` chains lint, typecheck and build itself.

**`studio/package.json` defines its own** `dev` · `build` · `validate` · `typegen`, because
`npm --prefix studio exec sanity -- …` runs the CLI with the *repo root* as its working directory and
fails with `ProjectRootNotFoundError`; a script inside `studio/package.json` runs in `studio/`. Its
`typegen` runs `sanity schema extract --enforce-required-fields --force` **before**
`sanity typegen generate`, which reads `schema.json`.

Never a script that deploys, pushes, or deletes — `preship.mjs` flags those. Deploying is `/publish`.
