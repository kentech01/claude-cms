# /test — the proof gate

Nothing reaches `/publish` without this. Read: skill `cms-test`. Gate:
`npm run cms:state -- --stage test`.

Run every step, in order, one plain command per call. Do not stop at the first failure — collect
everything, then report once. Record the result in `STATE.md` → Test runs (`/publish` reads it).

**Then fix, without asking.** Every BLOCKER and HIGH that needs no client input is yours to fix in this
run — spacing, a11y, metadata, headers, a rail, a label, an advisory with a patch. Fix, re-run the step
that found it, and report the run as it ended, not as it started. Do not ask "fix these now?"; the
answer is always yes. Only two things go to `Needs you:`: a finding that needs a **client fact or file**
(and that is a `[[PENDING]]`, not a question), and a finding whose fix would change the approved design
or the locked plan. Cap it at **3 fix rounds**; what is left over is listed with what you tried.

| # | Command | Must be |
|---|---|---|
| 1 | `npm ci` | clean install from the committed lockfile — a mismatch is a BLOCKER |
| 2 | `npm run verify` | lint + typecheck + build, no errors |
| 3 | `npm run build:mock` | the whole site renders with `CONTENT_SOURCE=mock`, `out/` written |
| 4 | `npm run studio:validate` | Sanity schema valid |
| 5 | `npm run studio:typegen` | typegen clean, no untyped GROQ result |
| 6 | `node tools/check-site.mjs --serve out --qa --pages <all routes>` | no BLOCKER at 390 / 768 / 1440 |
| 7 | `node tools/a11y.mjs --serve out --pages <all routes>` | no serious or critical axe violation |
| 8 | `node tools/system-lint.mjs` | no BLOCKER: no hex, no literal `font-size` and no second easing outside the token file. Spacing off the scale and a radius outside the family are HIGH |
| 9 | `node tools/preship.mjs --audit` | no BLOCKER: security floor, secrets, `NEXT_PUBLIC_` leaks, `_peer/` stand-ins, `[[PENDING]]`, `public/_headers`, lockfile, advisories |
| 10 | the SEO list in `cms-test` | unique title + description per route, canonical, sitemap, robots, JSON-LD, hreflang when multi-language |
| 11 | the editor path in `cms-test` | on the **test** Sanity project (`npm --prefix studio run preview`): create a page, reorder sections, change text, publish, rebuild shows it |
| 12 | `npm run serve:out` | `out/` at `http://127.0.0.1:4321/` for a person to click through every route — long-running, so give them the command, do not wait on it |

Step 8 answers "does it obey the design system?", next to step 6's "does it work?". It measures
everything against the **token file** — the stylesheet holding Tailwind's `@theme` — because that is
the one place those values may be literals. **A repo with no token file yet is skipped with a WARN, not
failed**, so the step is a no-op early in a run and in any project whose tokens arrive with an approved
landing page. Run it across the whole repo, not per route: a stray hex is a file-level fact.

**Open the screenshots** in `.cms/checks/site/` and write one verdict line per page and width
(`/about @390: ok | off: <what>`). A number without an opened screenshot is not evidence.

Steps 1–10 need no cloud project. Step 11 needs the free **test** Sanity project — never a client's real
one. If it is not set up yet, say so and leave step 10 open; `/publish` will not pass without it.

**Say which machine `localhost` is.** `127.0.0.1:4321` and the Studio's `localhost:3333` are on the
machine that ran the command — the operator's own. Nobody else can open them, and neither is a link to
send the client; the shareable preview comes from `/publish`. Name the machine in the report so nobody
waits for a URL that was never going to open for them.

## Report (≤ 12 lines)

```
**Done:** /test · <n> routes × 390/768/1440 · BLOCKER <n> · HIGH <n> · axe serious/critical <n>
**Evidence:** .cms/checks/site-check.json · a11y-*.json · system-lint.json · preship.json · verify ✓ · mock build ✓
**Blockers:** <each: route@width · check · detail>
**High:** <each>
**Open:** <[[PENDING]] count · empty ImageSlots · editor path if not run>
**Needs you:** nothing | <only a client fact, or a fix that would change the approved design>
**Next:** /fix <first blocker>  —  or /publish when this run is clean.
```

**A run is `clean` when BLOCKER is 0 and every HIGH is either fixed or explained.** An explained HIGH
still allows a clean result: write the finding and why it is right as-is in `PLAN.md` → Decisions, and
count it in the **Explained HIGH** column of the run. An unexplained HIGH, any BLOCKER, or an axe
serious/critical leaves the run `not clean`. Judging each HIGH is the point of the gate — `check-site`
already drops the ones it can explain itself (spacing from a declared token, content inside a closed
`<details>`, focus-only hidden links, viewport-pinned elements).

Write the exact word `clean` or `not clean` in the Result cell, with the date and the commit SHA, into
`STATE.md` → Test runs. `/publish` matches that cell exactly: "clean (2 explained)" does not open the
gate, and the counts go in their own columns.

Last line: `Next: /publish — Cloudflare preview, then the domain record for Ken.`
