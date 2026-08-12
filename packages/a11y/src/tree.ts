/*
  THE ACCESSIBILITY TREE, READ THE WAY A SCREEN READER READS IT.

  A screen reader does not read the DOM. It reads the platform accessibility
  tree the engine computes FROM the DOM — roles resolved through the HTML-AAM
  mappings, names through the accname algorithm, states from ARIA and from the
  element's own semantics. Every claim in this kit's docs about what something
  "announces as" is a claim about that tree, and until now not one of them had
  ever been read back.

  WHAT THIS PROVES AND WHAT IT DOES NOT. Chrome's computed tree is what Chrome
  exposes to the platform APIs that JAWS, NVDA and VoiceOver consume. Getting it
  right is NECESSARY for a screen reader to say the right thing, and it is the
  layer where the bugs actually live: a name concatenated from the wrong nodes,
  a state that never updates, a control that is not in the tree at all.

  It is not SUFFICIENT, and this harness must never be described as if it were.
  It cannot tell you what NVDA reads out, in what order, in which mode, or
  whether a live region interrupted something a user was mid-way through. Two
  engines can compute the same tree and two screen readers can narrate it
  differently. The support matrices stay "not yet verified" until a human sits
  down with the named pairing (AGENTS.md); what this buys that human is a pass
  spent on announcement flow rather than on rediscovering a broken name.

  It also reads CHROME. The roadmap's first-priority combination is NVDA with
  Firefox, whose tree is computed by a different engine. Names and roles are
  specified (accname, HTML-AAM) and largely agree; where they do not, this
  harness is silent about it.
*/

import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { globSync } from "node:fs";

/*
  puppeteer-core ships no browser on purpose. Prefer a Chrome from puppeteer's
  own cache, because that one is pinned and reproducible; fall back to the
  system install so a fresh clone is not blocked on a download. Neither path is
  guessed silently — if both miss, the error names both places it looked.
*/
export function findChrome(): string {
  const cache = join(homedir(), ".cache", "puppeteer");
  const cached = globSync(`${cache}/chrome/*/chrome-*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`)
    .concat(globSync(`${cache}/chrome/*/chrome-linux64/chrome`))
    .sort();
  if (cached.length > 0) return cached[cached.length - 1] as string;

  for (const p of [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ]) {
    if (existsSync(p)) return p;
  }

  throw new Error(
    `No Chrome found. Looked in ${cache}/chrome/*, then the usual install paths.\n` +
      `Fix: npx @puppeteer/browsers install chrome@stable`,
  );
}
