# STATE.md — stage, approvals, test runs, run log

Committed. Written by the agent after every phase and page; `node tools/state.mjs` reads it, and
`/publish` refuses to run without the rows below. Approvals are the user's own words only ("ok",
"approved") — never assumed.

## Stage

| Field | Value |
|---|---|
| Stage | `intake` → `model` → `studio` → `wire` → `pages` → `test` → `publish` → `done` |
| Current | intake |
| Branch | cms |

## Approvals

| What | Approved by | Date | Note |
|---|---|---|---|
| intake (plan + content model) | | | |
| publish go-ahead (coordinator) | | | |

## Pages

Status: `ok` · `needs review` (3 rounds or 45 minutes reached — reason in the note) · `deferred`.

| Route | Sections | Status | Rounds | Minutes | Note |
|---|---|---|---|---|---|
| | | | | | |

## Test runs

`/publish` reads this table: it needs a `clean` row whose commit matches the current `HEAD`.

| Date | Commit | Result | BLOCKER | HIGH | axe serious/critical | Editor path | Note |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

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
