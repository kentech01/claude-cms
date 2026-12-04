# /publish — Cloudflare, then handoff

Read: skill `publish-cloudflare`, then `editor-handoff`. Gate:
`npm run cms:state -- --stage publish` — it refuses unless **all** of these hold:

1. `STATE.md` → Test runs has a `clean` row for the current commit.
2. `STATE.md` → Approvals has the coordinator's **publish go-ahead** row filled.
3. No `[[PENDING]]` left under the code root and `public/_peer/` does not exist.
4. `PLAN.md` → Ops has the domain, the Sanity project ID and the form inbox — or `N/A`, which means no
   form was built and there is none to test.

Any one missing → stop, name it, stop there. Never publish during a test or a demo.

## Steps

1. **Read the current Cloudflare docs** through the Cloudflare Docs MCP — Workers static assets,
   Workers Builds, deploy hooks. Never from memory; these change.
2. `npm run verify` locally, `out/` written.
3. **Merge to `main`**: `git switch main`, `git merge --no-ff cms`, then the coordinator pushes.
   You never push and never force anything.
4. **Variables.** Build-time public: site URL, Sanity project ID / dataset / API version, Turnstile
   site key. Worker secrets: Turnstile secret, email provider key. Plus the `send_email` binding to the
   client's verified address and the rate-limit binding. Names match `.env.example`. **Nothing secret in
   `wrangler.jsonc` or git.**
5. **Preview URL first.** Check `/`, every key route, one Sanity-driven page, `sitemap.xml`,
   `robots.txt`, the 404, and that `public/_headers` actually arrives in the response headers.
6. **Custom domain.** The client's real domain arrives here, not at intake. Decide apex vs `www` once,
   HTTPS enforced, `metadataBase` = the live host (it was the Vercel host during the build).
   Fill `PLAN.md` → Overview → Live domain now; the gate above reads it.
   **You never change DNS**: write the exact records into `PLAN.md` → Ops and hand them to Ken.
7. **Publish → rebuild.** Create the Workers Builds deploy hook, add it as the Sanity webhook. The hook
   URL is a secret: it lives **only** in the Sanity webhook settings, with a rotation date in the
   handoff. Publish a test edit, time the rebuild, record the minutes in `PLAN.md` → Decisions.
8. **Analytics:** Cloudflare Web Analytics (cookieless) unless `PLAN.md` says otherwise; its hosts go
   into the CSP.
9. **Production smoke test.** Conversion paths (call · WhatsApp · and the form end-to-end to the test
   inbox **only if a form was built**; with `N/A` there is no form and no spam trap to check), 404,
   mobile nav, age gate if any, reduced motion. `check-site` only runs on
   loopback, so on production open the browser console instead: **no CSP violations, no errors**.
10. **Lighthouse** on production, mobile, median of 3 (Chrome DevTools MCP, isolated): Performance,
    Accessibility, Best Practices, SEO ≥ 90 · LCP < 2.5s · CLS < 0.1 · INP < 200ms. Failing → cut image
    weight, then scroll reveals, then any heavy library; or log a waiver in `PLAN.md`.
11. **Handoff** (`editor-handoff`): finish `docs/editor-guide.md` with real Studio screenshots, invite
    the editors by email, set the CORS origins, list accounts, env-var names and rotation dates.
12. Update `PLAN.md` → Ops (live URL, Lighthouse, status Launched) and `STATE.md` → Run log.

**You never email the client.** Deliver the files and the guide; a person sends them.

## Report (≤ 12 lines)

```
**Done:** live at <url> · preview <url> · Workers static assets (+ form Worker, if a form was built)
**Evidence:** smoke test ✓ (conversion · form if built · 404 · nav · reduced motion) · console: no CSP errors
**Lighthouse (prod, mobile, median 3):** P <n> · A <n> · BP <n> · SEO <n> · LCP <n> · CLS <n> · INP <n>
**CMS:** publish → rebuild in <n> min · editors invited · guide docs/editor-guide.md
**For Ken:** <DNS records, exactly> · deploy-hook rotation <date>
**Needs you:** 1. Send the editor guide and accounts to the client [ok]
**Next:** handoff — a person sends the guide; keep the cms branch until the client signs off.
```
