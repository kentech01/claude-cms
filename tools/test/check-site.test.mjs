import { test } from "node:test";
import assert from "node:assert/strict";
import { judge, render } from "../check-site.mjs";
import { render as renderA11y, WIDTHS } from "../a11y.mjs";

/** The shape pageQaFacts returns, with nothing wrong. */
const facts = (over = {}) => ({
  overflow: { scrollWidth: 390, clientWidth: 390 },
  brokenImages: [], viewportMeta: true, h1: 1, bands: [], pending: [], peerRefs: 0,
  outside: [], texts: [], centred: [], spacing: [], groups: [], taps: [], reducedMotion: true,
  heavyImages: [], noAlt: [], imageSlots: [], base: 4, named: [],
  ...over,
});
const rt = (over = {}) => ({ errors: [], failed: [], csp: [], loop: { mutations: 0, requests: 0, longTaskMs: 0 }, ...over });
const sev = (f, check) => f.find((x) => x.check === check)?.severity;

test("a healthy page produces no findings", () => {
  assert.deepEqual(judge(facts(), rt()), []);
});

test("overflow, console errors, CSP violations and broken images are BLOCKERs", () => {
  assert.equal(sev(judge(facts({ overflow: { scrollWidth: 430, clientWidth: 390 } }), rt()), "Horizontal overflow"), "BLOCKER");
  assert.equal(sev(judge(facts(), rt({ errors: ["TypeError: x is not a function"] })), "Console error"), "BLOCKER");
  assert.equal(sev(judge(facts(), rt({ csp: ["img-src blocked https://evil"] })), "CSP violation"), "BLOCKER");
  assert.equal(sev(judge(facts({ brokenImages: ["img.hero"] }), rt()), "Broken image"), "BLOCKER");
});

test("one pixel of scroll width is tolerated, two are not", () => {
  assert.deepEqual(judge(facts({ overflow: { scrollWidth: 391, clientWidth: 390 } }), rt()), []);
  assert.equal(sev(judge(facts({ overflow: { scrollWidth: 392, clientWidth: 390 } }), rt()), "Horizontal overflow"), "BLOCKER");
});

test("a missing favicon is noise, a missing page is not", () => {
  assert.equal(sev(judge(facts(), rt({ failed: ["404 /favicon.ico"] })), "Failed request"), "WARN");
  assert.equal(sev(judge(facts(), rt({ failed: ["404 /about"] })), "Failed request"), "BLOCKER");
});

test("the wrong number of h1 elements is a BLOCKER either way", () => {
  assert.equal(sev(judge(facts({ h1: 0 }), rt()), "Headings"), "BLOCKER");
  assert.equal(sev(judge(facts({ h1: 2 }), rt()), "Headings"), "BLOCKER");
});

test("a render loop is detected from mutations, requests or a busy main thread", () => {
  assert.equal(sev(judge(facts(), rt({ loop: { mutations: 400, requests: 0, longTaskMs: 0 } })), "Possible infinite loop"), "BLOCKER");
  assert.equal(sev(judge(facts(), rt({ loop: { mutations: 0, requests: 40, longTaskMs: 0 } })), "Possible infinite loop"), "BLOCKER");
  assert.equal(sev(judge(facts(), rt({ loop: { mutations: 0, requests: 0, longTaskMs: 2500 } })), "Possible infinite loop"), "BLOCKER");
});

test("stand-ins always block; PENDING and empty slots get stricter at publish", () => {
  assert.equal(sev(judge(facts({ peerRefs: 3 }), rt()), "Reference stand-ins"), "BLOCKER");
  assert.equal(sev(judge(facts({ pending: ["hero.headline"] }), rt()), "Pending content"), "WARN");
  assert.equal(sev(judge(facts({ pending: ["hero.headline"] }), rt(), { launch: true }), "Pending content"), "BLOCKER");
  assert.equal(sev(judge(facts({ imageSlots: ["gallery-1"] }), rt()), "Empty image slots"), "WARN");
  assert.equal(sev(judge(facts({ imageSlots: ["gallery-1"] }), rt(), { launch: true }), "Empty image slots"), "HIGH");
});

test("an off-centre block is reported past the tolerance, not inside it", () => {
  assert.equal(judge(facts({ centred: [{ sel: "form", leftGap: 100, rightGap: 102 }] }), rt()).length, 0);
  assert.equal(sev(judge(facts({ centred: [{ sel: "form", leftGap: 80, rightGap: 120 }] }), rt()), "Off-centre"), "HIGH");
});

test("spacing from a declared token is not off-scale, whatever px it resolves to", () => {
  // A clamp() gutter resolves to a fractional px that is on no round scale — the shape that produced
  // most of the HIGH noise. Flagged when authored as a raw value, accepted when it comes from a token.
  // clamp(1rem, 3.5vw, 2.5rem) at 391px resolves to 13.7px: off every round scale, and correct.
  const clampGutter = [{ sel: "section.hero", vals: [["paddingLeft", 13.7], ["paddingRight", 13.7]] }];
  assert.equal(sev(judge(facts({ spacing: clampGutter }), rt()), "Off-scale spacing"), "HIGH", "a raw 13.7px is still reported");
  const viaToken = clampGutter.map((s) => ({ ...s, tokenKeys: ["paddingLeft", "paddingRight"] }));
  assert.deepEqual(judge(facts({ spacing: viaToken }), rt()), [], "the same value through var()/clamp() is not");
  // Resolving the token to px also clears it, with no tokenKeys at all.
  assert.deepEqual(judge(facts({ spacing: clampGutter, named: [13.7] }), rt()), []);
});

test("a token gutter excuses only its own properties, not the whole element", () => {
  // Verified in a browser: clamp(1rem, 4.3vw, 3rem) at 391px → 16.813px left/right, with a
  // hand-written padding-bottom: 37px on the same section. The gutter is fine; the 37px is not.
  const f = judge(facts({
    spacing: [{
      sel: "[band rooms] section",
      vals: [["paddingRight", 16.813], ["paddingLeft", 16.813], ["paddingBottom", 37]],
      tokenKeys: ["paddingRight", "paddingLeft"],
    }],
  }), rt());
  const found = f.find((x) => x.check === "Off-scale spacing");
  assert.equal(found?.severity, "HIGH", "the hand-written value is still reported");
  assert.match(found.detail, /paddingBottom 37px/);
  assert.ok(!/16\.81/.test(found.detail), "the clamp gutter is not named");
});

test("off-scale spacing and uneven sibling gaps are HIGH", () => {
  const f = judge(facts({ spacing: [{ sel: "section.hero", vals: [["padding-top", 37]] }] }), rt());
  assert.equal(sev(f, "Off-scale spacing"), "HIGH");
  assert.match(f.find((x) => x.check === "Off-scale spacing").detail, /37px/);

  const gaps = judge(facts({ groups: [{ sel: "ul.cards", rects: [
    { top: 0, left: 0, width: 100, height: 100 },
    { top: 0, left: 120, width: 100, height: 100 },
    { top: 0, left: 260, width: 100, height: 100 },
  ] }] }), rt());
  assert.equal(sev(gaps, "Uneven gaps"), "HIGH");
});

test("render puts BLOCKERs first and always ends with a Next line", () => {
  const results = [
    { route: "/", width: 390, findings: [{ severity: "HIGH", check: "Off-centre", detail: "form" }] },
    { route: "/about", width: 1440, findings: [{ severity: "BLOCKER", check: "Headings", detail: "0 h1" }] },
  ];
  const text = render({ results, summary: { BLOCKER: 1, HIGH: 1, WARN: 0 } }, { pages: ["/", "/about"], widths: [1440, 390] });
  const lines = text.split("\n");
  assert.match(lines[0], /BLOCKER 1 · HIGH 1/);
  assert.match(lines[1], /^ {2}BLOCKER/, "the BLOCKER is listed before the HIGH");
  assert.match(lines.at(-2), /open them and write one verdict line/);
  assert.match(lines.at(-1), /^Next: \/fix every BLOCKER/);
});

test("a11y checks the phone and desktop widths and flags serious violations", () => {
  assert.deepEqual(WIDTHS, [390, 1440]);
  const clean = renderA11y({ "home@390": [], "home@1440": [] });
  assert.equal(clean.serious, 0);
  assert.match(clean.text, /No serious or critical/);

  const bad = renderA11y({
    "home@390": [{ id: "color-contrast", impact: "serious", nodes: 4, help: "Elements must have sufficient contrast" }],
    "home@1440": [{ id: "image-alt", impact: "critical", nodes: 1, help: "Images must have alternate text" }],
  });
  assert.equal(bad.serious, 2);
  assert.match(bad.text.split("\n")[0], /critical/, "the critical one is listed first");
  assert.match(bad.text.split("\n").at(-1), /BLOCKER/);
});
