---
name: publish-cloudflare
description: >-
  Runs /publish — static export on Cloudflare Workers assets plus the form Worker:
  variables and secrets, preview URL first, the custom-domain records handed to the
  coordinator, the Sanity webhook to a Workers Builds deploy hook, cookieless
  analytics, the production smoke test including CSP, and Lighthouse on production.
  Only with the coordinator's go-ahead.
---

# Publish to Cloudflare

## Gate — all of it, or stop

1. `STATE.md` → Test runs has a **`clean`** row for the current commit.
2. `STATE.md` → Approvals has the coordinator's **publish go-ahead** row filled.
3. No `[[PENDING]]` under the code root; `public/_peer/` does not exist.
4. `PLAN.md` → Ops has the domain, the Sanity project ID and the form inbox — or `N/A`, which means no
   form was built and there is none to test. The domain is supplied here, at publish, not at intake.

Never during a test or a demo. **Never push code** — the coordinator pushes; Workers Builds deploys
from the repo. **Never change DNS** — you produce the records, Ken applies them.

## 1 · Current docs first

Read the Cloudflare Docs MCP for Workers static assets, Workers Builds and deploy hooks. These change;
memory is not a source. Same for `next-sanity` behaviour through Context7.

## 2 · Build config

`wrangler.jsonc`:

- `assets.directory = "./out"`, with the SPA/404 behaviour matching the static export
- with a form: `main = "src/worker.ts"` (the Worker's real path in the landing repos — a literal file, not a `<code>/` path) and `assets.run_worker_first = ["/api/*"]`
- no inbox, so no form: **no `main`, no `/api/*` route, no Worker secrets** — assets only
- **no secrets in this file, ever**

Confirm `public/_headers` ships CSP, `Strict-Transport-Security`, `X-Content-Type-Options`,
`Referrer-Policy` and `Permissions-Policy`. A static export ignores `next.config` headers, so
`_headers` is the only place they come from — and the Worker must set the same headers on its own
responses, because `_headers` does not cover them.

CSP hosts to add, only if actually in use: `https://cdn.sanity.io` (images),
`https://challenges.cloudflare.com` (Turnstile, script-src and frame-src),
`https://static.cloudflareinsights.com` + `https://cloudflareinsights.com` (Web Analytics).

## 3 · Variables and secrets

| Kind | Values |
|---|---|
| Build-time public | site URL · Sanity project ID, dataset, API version · Turnstile site key |
| Worker secrets | Turnstile secret · email provider key, if the provider is not the binding |
| Bindings | `send_email` to the client's **verified** address · Workers Rate Limiting, keyed by client IP |

Names match `.env.example`. Nothing secret in a `NEXT_PUBLIC_` variable. The person signs in to
`wrangler` themselves.

## 4 · Preview URL first

Deploy to the preview URL and check, by opening them: `/`, every key route, one page the editor created
in Sanity, `sitemap.xml`, `robots.txt`, the 404, and the response headers (is `_headers` arriving?).
Only after that, the domain.

## 5 · Custom domain

Apex vs `www` decided once and written down, HTTPS enforced, `metadataBase` = the live host.
Write the **exact records** into `PLAN.md` → Ops and hand them to Ken. You never touch DNS.

## 6 · Publish → rebuild

1. Create the Workers Builds **deploy hook**.
2. Add it as a Sanity **webhook** on document publish.
3. The hook URL is a secret: it lives only in the webhook settings. Put its **rotation date** in the
   handoff, not the URL.
4. Publish a test edit, time the rebuild, write the minutes into `PLAN.md` → Decisions — the editor
   guide must tell the client how long their change takes.

## 7 · Analytics

Cloudflare Web Analytics (cookieless, so no banner) unless `PLAN.md` says otherwise. Add its hosts to
the CSP; verify no CSP violation appears in the console afterwards.

## 8 · Production smoke test

`check-site` runs on loopback only, so this part is by hand on the live URL, console open:

conversion paths (call · WhatsApp · and the form end-to-end to the test inbox only if a form was
built) · the honeypot and time-trap
still silently succeed · 404 · mobile nav · age gate if any · reduced motion · **no CSP violations and
no console errors**.

## 9 · Lighthouse

Production, mobile, median of 3, through the Chrome DevTools MCP (isolated): Performance,
Accessibility, Best Practices, SEO ≥ 90 · LCP < 2.5s · CLS < 0.1 · INP < 200ms. Failing → cut image
weight, then scroll reveals, then any heavy library; or log a waiver with the reason in `PLAN.md`.

## 10 · Record it

`PLAN.md` → Ops: live URL, preview URL, Lighthouse numbers, rebuild minutes, status **Launched**.
`STATE.md` → Run log. Then `editor-handoff`.

## Report (≤ 10 lines)

```
**Done:** live at <url> · preview <url> · Workers static assets (+ form Worker, if a form was built)
**Evidence:** smoke test ✓ (conversion · form if built · 404 · nav · reduced motion) · console: no CSP errors
**Lighthouse (prod, mobile, median 3):** P <n> · A <n> · BP <n> · SEO <n> · LCP <n> · CLS <n> · INP <n>
**CMS:** publish → rebuild in <n> min
**For Ken:** <DNS records, exactly> · deploy-hook rotation <date>
**Needs you:** 1. Send the editor guide and accounts to the client [ok]
**Next:** editor-handoff.
```
