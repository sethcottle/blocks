/*
  DUMP — read the computed accessibility tree for every named part on a page.

  This is the exploration tool, not the test. Expectations written from a
  component's SOURCE record what its author believed the engine would do;
  expectations written from this dump record what the engine actually does, and
  the gap between the two is the entire reason to build this. Run it, read it,
  and only then write checks — a check that merely restates the source would
  pass on the day a component's semantics were wrong.

  Usage:
    pnpm --filter @blocks-md/a11y dump /tabs/ /footnote-preview/
*/

import { launch } from "puppeteer-core";
import { axFor, queryAll } from "./session.ts";
import { findChrome } from "./tree.ts";

const BASE = process.env.BLOCKS_PLAYGROUND ?? "http://localhost:8123";

/* Properties every node carries and nobody asserts on — printing them buries
   the ones that matter. These are the engine's defaults, not claims this kit
   makes about any component. */
const NOISE = new Set(["editable", "settable", "atomic", "relevant", "busy", "multiline"]);

const paths = process.argv.slice(2);
if (paths.length === 0) {
  console.error("usage: dump.ts <playground path>…   e.g. dump.ts /tabs/");
  process.exit(2);
}

const browser = await launch({ executablePath: findChrome(), headless: true });
try {
  for (const path of paths) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(BASE + path, { waitUntil: "networkidle0" });
    await page
      .waitForFunction(() => document.documentElement.hasAttribute("data-blocks-ready"), {
        timeout: 5000,
      })
      .catch(() => {});
    const cdp = await page.createCDPSession();
    await cdp.send("DOM.enable");
    await cdp.send("Accessibility.enable");

    console.log(`\n${"=".repeat(78)}\n${path}\n${"=".repeat(78)}`);

    const nodeIds = await queryAll(cdp, "[data-blocks-part]");
    const seen = new Set<string>();
    for (const nodeId of nodeIds) {
      const { node } = (await cdp.send("DOM.describeNode", { nodeId })) as {
        node: { attributes?: string[] };
      };
      const attrs = node.attributes ?? [];
      const partIndex = attrs.indexOf("data-blocks-part");
      const part = partIndex >= 0 ? (attrs[partIndex + 1] as string) : "";
      /* One example per part name is enough to read; a demo page repeats each
         part a dozen times and the second never says anything new. */
      if (seen.has(part)) continue;
      seen.add(part);

      const ax = await axFor(cdp, nodeId);
      console.log(`\n  ${part}`);
      /* "ignored" alone means almost nothing — Chrome folds ordinary
         containers away as "uninteresting" while still exposing their text.
         Print the REASON, and only call it hidden when it truly is. */
      const status = ax.hiddenFromAt
        ? `HIDDEN FROM AT (${ax.ignoredReasons.join(", ")})`
        : ax.ignored
          ? `${JSON.stringify(ax.role)} — folded away (${ax.ignoredReasons.join(", ")}), text still exposed`
          : JSON.stringify(ax.role);
      console.log(`    role  ${status}`);
      if (ax.name) console.log(`    name  ${JSON.stringify(ax.name)}`);
      if (ax.description) console.log(`    desc  ${JSON.stringify(ax.description)}`);
      const props = Object.entries(ax.props)
        .filter(([k]) => !NOISE.has(k))
        .map(([k, v]) => `${k}=${JSON.stringify(v)}`);
      if (props.length) console.log(`    ${props.join("  ")}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
