# /fix &lt;issue&gt; — the fix protocol

Most failures are not the bug being hard; they are a symptom fixed without finding the cause, or one
occurrence fixed out of four. Follow every step. Never say "fixed" without step 6's output.

1. **Restate** in one line: what · where · which width or route · what must not change.
2. **Reproduce.** A command, a screenshot or a `check-site` finding that shows it. Nothing reproduces
   it → ask once, with your best guess as the default.
3. **Root cause**, not the symptom (1–2 lines). "The reveal fires on the first screen" is a symptom;
   "`ScrollReveal` wraps the hero" is a cause.
4. **Every occurrence.** Grep the pattern across the code root and `studio/`. List every related error from
   `npm run verify` and `node tools/check-site.mjs`. Nothing is dismissed as unrelated without being
   listed first.
5. **Fix surgically.** Change only what you named. A global problem is fixed sitewide in one pass, then
   spot-checked on more than one route — never one route at a time.
6. **Verify.** The reproduction again, then `npm run verify`, then `check-site` on the affected routes.
   **Paste the result lines.**
7. **Loop check.** `useEffect` dependencies, no `setState` during render, no scroll/resize listener
   setting state on every event without a guard, no redirect loop, no recursive import, build under
   5 minutes, `check-site` loop detector clean.
8. **Collateral.** Re-check motion, sticky header and reduced motion after any shared-component change.
9. **Report** with the response contract.

Three failed attempts → undo your own last change (edit it back; no `git reset --hard`), log it in
`STATE.md` → Run log, and ask with two concrete options.

Last line: `Next: <the step that was interrupted>`.
