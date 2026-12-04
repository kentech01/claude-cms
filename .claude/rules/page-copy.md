# Page copy

What words go on a page that is not the landing page, and where a fact may come from. The landing page
set the voice, and which **slot** you are filling decides where the words come from (rules C9a, C9c,
C13):

| Slot | Words come from |
|---|---|
| headings, subheadings, section descriptions | **written new for this page's job** (C9c) — never lifted from the landing page, or every page reads the same |
| an intro or lead paragraph | **a sentence from the approved landing copy, word for word** (C9a) — already approved, so it invents nothing. Never paraphrased; logged in `PLAN.md` → Decisions |
| any company fact inside either | the landing copy, or what the user supplied in this run, **and nowhere else** (C13) |
| nothing covers it | `PendingText` / `ImageSlot` / `[[PENDING]]`, plus a row in the Content checklist |

The two copy rules pull in opposite directions on purpose: C9c keeps a page from reading like the
landing page, C9a keeps anyone from inventing. A slot is governed by one of them, never both.

## The landing page is the voice, and it is never rewritten

Read its copy before writing any. Match what is already there:

- **Language.** Exactly the languages the repo has, in the same proportions. "Anglisht dhe shqip" means
  both, with the main one at `/` (rule C6).
- **Voice.** Register (formal or familiar), person (we / the company's name), sentence length, whether
  headings are phrases or sentences, whether the copy uses exclamation marks, how the CTA is phrased.
- **Vocabulary.** The client's own words for their own things — Products if the landing page says
  Products, Work if it says Work. Never a synonym that reads better in English.

The landing page's own copy is **not** edited, improved, shortened or translated in a CMS run. It moves
into Sanity unchanged (rule D1).

## Each page does its own job

| Page | What its copy is for |
|---|---|
| About | the company's story: who they are, how long, what they care about, who it is for |
| Services | each service explained in its own words — what it is, who it is for, what is included |
| Gallery | what the visitor is looking at, and why it is worth looking at |
| Contact | reaching them: which channel does what, when they answer, where they are |
| Legal | nothing written here. Headings and `[[PENDING]]` until the client or their lawyer sends it (C4) |

A heading that would fit equally on any of them is a sign the page has no job yet. Write the heading
the page needs, then check it against the archetype's **copy budget** — new copy obeys the same
character budgets and the same Sanity validation as the landing page's blocks
(`.claude/rules/content-model.md`). An intro or lead is the exception to "written new": there, an
approved landing sentence that fits the page is better than anything invented (C9a).

## Where a fact may come from — nowhere else

**Two sources:** the landing page's own copy, and whatever the user supplied for this run — a client
brief in the repo, or their own message. That is the whole list. Intake asks nothing (D2b), so nothing
arrives by asking: a fact is either already there or it is `[[PENDING]]`.

**Never invented, not even plausibly:**

> a price · a discount · a guarantee or warranty · a certification, licence or permit · an award ·
> a rating or review · a team member's name or title · a client or partner name · the year founded ·
> a headcount · years of experience · opening hours · a phone number, address or email

A plausible invention is worse than a visible gap: it reads right, so it is approved without anyone
checking, and then it is live in the client's name. "Founded in 2015" and "over 200 happy clients" are
the two that get written by accident.

**What to do instead**, every time:

1. Put `[[PENDING: what is needed]]` in the slot — or `<PendingText lines={n}>` for a whole block of
   copy, `<ImageSlot ratio="…" />` for a photo (rule C2).
2. Add a row to `PLAN.md` → Content checklist naming the fact and who supplies it.
3. Leave it. The `[[PENDING]]` list is the email a person sends the client (C7), and `preship` blocks
   publish while any remain (F2).

A section whose only interesting content would be an invented fact should not be in the plan at all —
say so instead of filling it.

## Done when

Every new page's headings and descriptions are about **that** page · every intro or lead is either an
approved landing sentence, word for word and logged, or `PendingText` · the voice matches the landing
page · every number, name and claim traces to the landing copy or the intake message · everything else
is a marked placeholder with a row in the Content checklist.
