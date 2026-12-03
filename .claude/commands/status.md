# /status — where are we?

Run `npm run cms:state` (or `node tools/state.mjs` if the kit scripts are not in `package.json` yet) and
show its output as it is, ≤ 12 lines. **Change nothing.** Do not fix, do not build, do not commit.

If it reports a tooling BLOCKER, show the exact fix command it printed and stop there.

The last line is the one `state.mjs` printed: `Next: …`.
