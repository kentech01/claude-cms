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
- Its own `package.json` with a pinned `sanity` version, **and its own scripts** (listed in
  `.claude/rules/stack.md`). Never a bare `npx sanity` — that resolves an unpinned version — and never
  `npm --prefix studio exec sanity -- …` from the repo root: `--prefix` finds the binary but leaves the
  working directory at the root, so the CLI cannot see `studio/sanity.config.ts` and stops with
  `ProjectRootNotFoundError`. A script defined inside `studio/package.json` runs in `studio/`, which is
  what `npm run studio:validate` and `npm run studio:typegen` call.
- Create the real cloud project **only after** the model is confirmed. Everything up to that point works
  in mock mode.

### Creating the project — inside the Thrio organisation, by a person

Every client project lives in organisation **`okvwvvxjr`**
(<https://www.sanity.io/organizations/okvwvvxjr>), recorded in the kit at `tools/thrio.json` →
`sanity_org_id` and in `.env.example` as `SANITY_ORGANIZATION_ID`. A project created outside it is invisible to the team that has to maintain
it, and moving one afterwards is a support request.

```
sanity organizations list          # confirms the id before creating anything
sanity init --organization okvwvvxjr
```

The **operator runs both**, signed in as themselves (B7) — the agent never types a credential and never
creates the account. The web page is the other allowed way: sanity.io/manage → New project, with the
same organisation selected.

**Never the Sanity MCP `create_project`** (B7a, `mcp.md` § 2a): it returns a read **and** a write token
in its reply, so both are written into the session transcript the moment it is called, and it takes no
organisation. The rest of the Sanity MCP server stays useful once the project exists.

Then record the project **ID**, the dataset and the organisation id in `PLAN.md` → Ops. None of the
three is a secret — the site already ships the project id as `NEXT_PUBLIC_SANITY_PROJECT_ID`. A
**token** never goes in `PLAN.md`, the repo, `.mcp.json` or chat.

## 2 · Schema types

One file per type in `studio/schemaTypes/`, exported from an index.

```
siteSettings   singleton: name · NAP · phone · whatsapp · email · socials · nav labels · defaultSeo
page           title · slug (required, unique) · seo · sections[]
seo            object: title · description · ogImage · noIndex
<block>Block   one per archetype — the band inventory plus PLAN.md's approved new archetypes;
               fields are that archetype's slots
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
- **A new archetype's block is no different.** The ones `PLAN.md` → New section archetypes approved get
  the same slots-only fields, the same preview and the same copy-budget validation, and their component
  is built from the locked tokens and the existing UI primitives — never a new token, font or icon set.

## 3 · Types and validation

One plain command each:

- `npm run studio:validate` → schema valid.
- `npm run studio:typegen` → the extract then `typegen generate` (both inside `studio/`, see above).
  The generated types are committed. An untyped GROQ result is a BLOCKER: it is how a renamed field
  becomes a blank section in production instead of a build error.

## 4 · Mock fixtures — the site must build with no cloud project

`<code>/sanity/mock/*.json`, one file per query, **same shape as the GROQ result**, seeded from the
landing page's approved copy (its own copy module — `content/` or `lib/`, whichever this repo uses) and
its existing images.

`CONTENT_SOURCE=mock` makes `<code>/sanity/` read these instead of calling the API, so
`npm run build:mock` renders every page on any machine, offline, with no client account. This is what
`/test` runs on.

Keep them in step: a GROQ change and its fixture change go in the **same commit**. Drift here is the
one failure mode that passes every local check and breaks production.

## 5 · Seed script

`studio/scripts/seed.ts` writes the same approved copy into the dataset, so the client's first login
shows their real site, not an empty list. It reads its write token from the environment at run time and
never logs it. It takes **`--target=test`** or **`--project=<id>`** on the command line (default: the
config's client target), so seeding the test project needs no file edit and no `.env`.
**No lorem in Sanity** — an editor who sees lorem assumes the site is unfinished.

## 6 · UI check — pointing the Studio at the test project

The Studio UI needs a hosted dataset (Sanity has no offline Studio). There is **one shared Thrio test
project for every client run** — never a client's real one, and never a new one per project. Its ID
lives in the kit, in `tools/thrio.json` → `sanity_test_project.id`; read it from there, do not ask for
it. Empty? A person fills it once (the file says how, and the `sanity` CLI or sanity.io/manage is the
only way — never MCP `create_project`); until then say the editor path cannot run and leave it open.

The shared test project is created the same way and in the **same organisation** —
`sanity init --organization okvwvvxjr`, once for the team, never per client — so the editor path in
`/test` runs against a project that is inside the org like every client's.

There is no `.env` route to it: settings deny reading `.env*`, and only a script may carry a
`VAR=value` prefix. So **both targets are committed in `studio/sanity.config.ts`** and a script picks
one. A project ID and dataset **are not secrets** (the site ships the id as
`NEXT_PUBLIC_SANITY_PROJECT_ID`), so they belong in the config and in `PLAN.md` → Ops; a **token**
never is.

```ts
// studio/sanity.config.ts
const TARGETS = {
  client: { projectId: "<client project id>", dataset: "production" },
  test:   { projectId: "<tools/thrio.json sanity_test_project.id>", dataset: "production" },
};
const target = TARGETS[process.env.SANITY_STUDIO_TARGET === "test" ? "test" : "client"];
```

`npm --prefix studio run preview` then opens the Studio on the **test** project at
`localhost:3333` (`build:test` and `seed:test` take the same target; `dev` is the client's own project
once it exists). Nothing is edited to switch.

Check in the UI: every block appears in "add section" with a readable name, previews show real titles,
sections drag to reorder, a required field blocks publish with a clear message.

`localhost:3333` and `serve:out`'s `127.0.0.1:4321` are **on the machine running the command** — not a
URL anyone can be sent. A shareable preview comes from `/publish`.

## Report (≤ 10 lines)

```
**Done:** studio/ · <n> block types · <n> document types · dataset production
**Evidence:** studio:validate ✓ · studio:typegen ✓ · build:mock ✓ (<n> routes)
**Blocks:** <name → slots, one line each>
**Mock:** src/sanity/mock/<files> seeded from src/content
**Needs you:** nothing
**Next:** wire the existing bands to Sanity (phase F).
```
