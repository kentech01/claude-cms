# STATE.md — stage, approvals, test runs, run log

Committed. Written by the agent after every phase and page; `node tools/state.mjs` reads it, and
`/publish` refuses to run without the rows below. A **publish go-ahead** is the user's own words only
("ok", "approved") — never assumed. Intake is different: its defaults need no approval, so that row
reads `defaults (not asked)` unless the user actually said something (rule D2b).

## Stage

| Field | Value |
|---|---|
| Stage | `intake` → `model` → `studio` → `wire` → `pages` → `test` → `publish` → `done` |
| Current | intake |
| Branch | cms |

## Approvals

| What | Approved by | Date | Note |
|---|---|---|---|
| intake (plan + content model) | defaults (not asked) | | sitemap 7 · collection none · age gate none · org Thrio · copy as it exists |
| publish go-ahead (coordinator) | | | |

## Pages

Status: `ok` · `needs review` (3 rounds or 45 minutes reached — reason in the note) · `deferred`.

| Route | Sections | Status | Rounds | Minutes | Note |
|---|---|---|---|---|---|
| | | | | | |

## Test runs

`/publish` reads this table: it needs a `clean` row whose commit matches the current `HEAD`.

Result is the **exact word** `clean` or `not clean` — the gate matches that cell, so "clean (2
explained)" or "mostly clean" counts as not clean. A run is `clean` when **BLOCKER is 0 and every HIGH
is either fixed or explained**; an explained HIGH still allows a clean result. Explaining one means
writing the finding and why it is right as-is in `PLAN.md` → Decisions and counting it below — not
waving it through.

| Date | Commit | Result | BLOCKER | HIGH | Explained HIGH | axe serious/critical | Editor path | Note |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

## Run log

One line per step: time · step · result · next. Decisions also go to `PLAN.md` → Decisions.

| Time | Step | Result | Next |
|---|---|---|---|
| | | | |

## Open for the client

The list a person emails them. Every `[[PENDING]]`, every empty `ImageSlot`, every default accepted.

| Item | What is needed | Asked on |
|---|---|---|
| | | |
