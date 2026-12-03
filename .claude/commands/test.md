# /test — the proof gate

Nothing reaches `/publish` without this. Read: skill `cms-test`. Gate:
`npm run cms:state -- --stage test`.

Run every step, in order, one plain command per call. Do not stop at the first failure — collect
everything, then report once. Record the result in `STATE.md` → Test runs (`/publish` reads it).

| # | Command | Must be |
|---|---|---|
| 1 | `npm ci` | clean install from the committed lockfile — a mismatch is a BLOCKER |
| 2 | `npm run verify` | lint + typecheck + build, no errors |
| 3 | `npm run build:mock` | the whole site renders with `CONTENT_SOURCE=mock`, `out/` written |
| 4 | `npm run studio:validate` | Sanity schema valid |
| 5 | `npm run studio:typegen` | typegen clean, no untyped GROQ result |
| 6 | `node tools/check-site.mjs --serve out --qa --pages <all routes>` | no BLOCKER at 390 / 768 / 1440 |
| 7 | `node tools/a11y.mjs --serve out --pages <all routes>` | no serious or critical axe violation |
| 8 | `node tools/preship.mjs --audit` | no BLOCKER: security floor, secrets, `NEXT_PUBLIC_` leaks, `_peer/` stand-ins, `[[PENDING]]`, `public/_headers`, lockfile, advisories |
| 9 | the SEO list in `cms-test` | unique title + description per route, canonical, sitemap, robots, JSON-LD, hreflang when multi-language |
| 10 | the editor path in `cms-test` | on the **test** Sanity project: create a page, reorder sections, change text, publish, rebuild shows it |

**Open the screenshots** in `.cms/checks/site/` and write one verdict line per page and width
(`/about @390: ok | off: <what>`). A number without an opened screenshot is not evidence.

Steps 1–9 need no cloud project. Step 10 needs the free **test** Sanity project — never a client's real
one. If it is not set up yet, say so and leave step 10 open; `/publish` will not pass without it.

## Report (≤ 12 lines)

```
**Done:** /test · <n> routes × 390/768/1440 · BLOCKER <n> · HIGH <n> · axe serious/critical <n>
**Evidence:** .cms/checks/site-check.json · a11y-*.json · preship.json · verify ✓ · mock build ✓
**Blockers:** <each: route@width · check · detail>
**High:** <each>
**Open:** <[[PENDING]] count · empty ImageSlots · editor path if not run>
**Needs you:** 1. Fix every Blocker and High now? [ok]
**Next:** /fix <first blocker>  —  or /publish when this run is clean.
```

Clean run → write `clean` with the date and the commit SHA into `STATE.md` → Test runs.
Last line: `Next: /publish — Cloudflare preview, then the domain record for Ken.`
