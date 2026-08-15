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

import { existsSync, globSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/*
  puppeteer-core ships no browser on purpose. Prefer a Chrome from puppeteer's
  own cache, because that one is pinned and reproducible; fall back to the
  system install so a fresh clone is not blocked on a download. Neither path is
  guessed silently — if both miss, the error names both places it looked.
*/
export function findChrome(): string {
  const cache = join(homedir(), ".cache", "puppeteer");
  const cached = globSync(
    `${cache}/chrome/*/chrome-*/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`,
  )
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

/*
  HOW THE BROWSER IS LAUNCHED, in one place because three entry points launch
  it and three copies of a flag list drift.

  `--no-sandbox` on CI, and only on CI. Chrome's zygote sandbox needs
  unprivileged user namespaces; GitHub's Ubuntu runners restrict those through
  AppArmor, so the browser aborts at startup with "No usable sandbox!" before
  it opens a single page. That is what failed the first real CI run of this
  audit.

  It is a genuine reduction in isolation and it is worth being exact about the
  trade rather than waving it through. The sandbox exists to contain hostile
  page content. This harness loads one origin — a static server on localhost
  serving `apps/playground/dist`, which this same job built from this
  repository moments earlier. There is no navigation to anything else, no user
  input, and no network beyond that origin. On a developer's machine, where
  the sandbox works, it stays on: the flag is conditional so a local run is
  never quietly weaker than the one in CI.

  THE ALTERNATIVE, considered and not taken: GitHub's runners will re-enable
  unprivileged user namespaces for a job with
  `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`, which keeps
  Chrome's sandbox on. It is the stronger option where it applies, and it
  applies to exactly one environment — a GitHub-hosted Ubuntu runner with
  passwordless sudo. A contributor's fork on a different runner, a container,
  or a self-hosted box would fail again, and the failure ("No usable sandbox!"
  inside a Chrome stack trace) reads nothing like its cause. A flag in the
  harness works everywhere and is honest about what it gives up.

  `--disable-dev-shm-usage` is the companion fix rather than a precaution:
  containers give /dev/shm 64MB by default and Chrome writes its shared memory
  there, so without it a tab dies mid-run with an error that looks nothing
  like its cause.
*/
export function launchArgs(): string[] {
  return process.env.CI ? ["--no-sandbox", "--disable-dev-shm-usage"] : [];
}

/** Every launch in this package, so the flags above cannot drift apart. */
export function launchOptions(): { executablePath: string; headless: true; args: string[] } {
  return { executablePath: findChrome(), headless: true, args: launchArgs() };
}
