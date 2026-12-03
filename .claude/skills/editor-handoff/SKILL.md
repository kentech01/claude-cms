---
name: editor-handoff
description: >-
  Closes a CMS project — writes docs/editor-guide.md with real Studio screenshots
  for the five things an editor actually does, invites the editors, sets CORS
  origins, and lists accounts, environment-variable names, rebuild time and
  rotation dates. Use at the end of /publish.
---

# Editor handoff

A CMS the client is afraid to touch is a CMS they will ring you about every week. The guide is the
deliverable, not an afterthought.

## 1 · `docs/editor-guide.md`

One page, in the **client's language**, with a real screenshot per step (from the live Studio, after
publish). Exactly these five tasks, in this order:

1. **Sign in** — `<slug>.sanity.studio`, with the email they were invited on.
2. **Change text or a photo** on an existing page — find the page, open the section, edit, add alt text,
   **Publish**.
3. **Reorder sections** — drag in the sections list, publish.
4. **Add a page** — title, slug, add sections, publish; where it appears in the menu (and that the menu
   itself is set in `siteSettings`).
5. **See it live** — "your change appears in about **&lt;n&gt; minutes**", the real number measured at
   `/publish` step 6.

Then a short "what you cannot break" list: colours, fonts, spacing and layout live in the code, so no
edit can break the design. And a "what to ask us for" list: a new kind of section, a new language, a
design change.

No jargon. Not "GROQ", not "dataset", not "deploy hook".

## 2 · Access

- Invite each editor by email on the real project, with the **Editor** role — not Administrator.
- CORS origins: only where a browser actually queries Sanity. The site reads at build time, so usually
  only the Studio's own origin.
- No API token anywhere in the site or in git.

## 3 · The handoff record

In `PLAN.md` → Ops (and repeated in the guide only where the client needs it):

| Item | Written down |
|---|---|
| Accounts | GitHub repo · Cloudflare project · Sanity project ID and organisation · domain registrar |
| Owner after launch | who owns each account, and whether Thrio keeps access |
| Environment variables | **names only**, and where each one is set |
| Deploy hook | that it exists, where it lives (Sanity webhook settings), and its **rotation date** — never the URL |
| Rebuild time | the measured minutes |
| Open items | every `[[PENDING]]` and empty `ImageSlot` left, with what the client must send |

## 4 · The client's repo, if they want one

The client gets a **new repo**, not this one: the site only. Never `.claude/`, `tools/`, `PLAN.md`,
`STATE.md`, `claude-cms.lock`, `.cms/`, `research/` or anything naming another client. Run
`node tools/preship.mjs --handoff <dir>` over the export; no BLOCKER before it leaves.

## 5 · Delivery

Put the guide, the account list and the open-items list in the chat as files. **You never email the
client** — a person sends them.

## Report (≤ 8 lines)

```
**Done:** handoff ready · editor guide <n> steps with screenshots · <n> editors invited
**Evidence:** docs/editor-guide.md · PLAN.md Ops filled · preship --handoff: no BLOCKER
**Open for the client:** <[[PENDING]] and photo list, one line each>
**Needs you:** 1. Send the guide and the account list to the client [ok]
**Next:** keep the cms branch until the client signs off, then archive it.
```
