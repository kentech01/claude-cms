#!/usr/bin/env node
// Serve the static export on a fixed port so a PERSON can click through the site in a browser.
//   node tools/serve-out.mjs                 out/ on http://127.0.0.1:4321/
//   node tools/serve-out.mjs --port 4400 --dir out
//
// It keeps running until Ctrl-C — that is the point, so the tab stays usable. The agent does not run
// this and wait on it: it tells the person the command and the URL (`/test`, the editor path).
//
// 127.0.0.1 only: this is OUR build, on the machine that ran the command. Nobody else can reach it,
// and it is not a preview anyone can be sent — a preview URL comes from /publish.
import path from "node:path";
import { serveStatic } from "./lib/serve.mjs";

const argv = process.argv.slice(2);
const value = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : fallback; };

const dir = value("dir", "out");
const port = Number(value("port", "4321"));
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error("serve-out: --port must be an integer between 1024 and 65535");
  process.exit(1);
}

try {
  const srv = await serveStatic(dir, process.cwd(), { port });
  console.log(`serve-out · ${dir}/ at ${srv.url}`);
  console.log(`Open it on this machine — ${path.basename(process.cwd())} is served from here only.`);
  console.log("Next: click through every route, then Ctrl-C to stop.");
  const stop = async () => { await srv.close().catch(() => {}); process.exit(0); };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
} catch (e) {
  const msg = String(e.message || e).split("\n")[0];
  console.error(`serve-out: ${/EADDRINUSE/.test(msg) ? `port ${port} is already in use — pass --port <other>` : msg}`);
  process.exit(1);
}
