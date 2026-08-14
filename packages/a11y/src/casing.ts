/*
  DOES text-transform LEAK INTO THE ACCESSIBLE NAME?

  Chrome computes an element's accessible name from its RENDERED text, and
  rendered text has been through `text-transform`. So a heading whose source
  says "On this page", styled `text-transform: uppercase`, is exposed to the
  platform as "ON THIS PAGE" — and some screen readers treat a run of capitals
  as an initialism and spell it out, letter by letter.

  This is not a WCAG failure and it is not a bug in the kit's markup; it is a
  side effect of a purely visual declaration reaching a layer it has no
  business in. It is exactly the class of defect a tree audit exists to find
  and a source review never will, because nothing in the source is wrong.

  This tool reports every place the computed name differs from the DOM's own
  text only in case, which is the signature of the leak.
*/

import { launch } from "puppeteer-core";
import { axFor, queryAll } from "./session.ts";
import { findChrome } from "./tree.ts";

const BASE = process.env.BLOCKS_PLAYGROUND ?? "http://localhost:8123";

const paths = process.argv.slice(2);
if (paths.length === 0) {
  console.error("usage: casing.ts <playground path>…");
  process.exit(2);
}

const browser = await launch({ executablePath: findChrome(), headless: true });
let found = 0;
try {
  for (const path of paths) {
    const page = await browser.newPage();
    await page.goto(BASE + path, { waitUntil: "networkidle0" });
    await page
      .waitForFunction(() => document.documentElement.hasAttribute("data-blocks-ready"), {
        timeout: 5000,
      })
      .catch(() => {});
    const cdp = await page.createCDPSession();
    await cdp.send("DOM.enable");
    await cdp.send("Accessibility.enable");

    const seen = new Set<string>();
    for (const nodeId of await queryAll(cdp, "[data-blocks-part]")) {
      const ax = await axFor(cdp, nodeId);
      if (!ax.name) continue;

      const { object } = (await cdp.send("DOM.resolveNode", { nodeId })) as {
        object: { objectId: string };
      };
      const { result } = (await cdp.send("Runtime.callFunctionOn", {
        objectId: object.objectId,
        functionDeclaration: `function () {
          return JSON.stringify({
            text: (this.textContent || "").replace(/\\s+/g, " ").trim(),
            transform: getComputedStyle(this).textTransform,
            part: this.getAttribute("data-blocks-part"),
          });
        }`,
        returnByValue: true,
      })) as { result: { value: string } };
      const dom = JSON.parse(result.value) as { text: string; transform: string; part: string };

      /* The signature: same letters, different case. A name that differs by
         more than case came from somewhere else (aria-label, a describedby
         chain) and is not this leak. */
      if (dom.text && ax.name !== dom.text && ax.name.toLowerCase() === dom.text.toLowerCase()) {
        const key = `${dom.part}:${ax.name}`;
        if (seen.has(key)) continue;
        seen.add(key);
        found++;
        console.log(`${path}  ${dom.part}`);
        console.log(`    source text  ${JSON.stringify(dom.text)}`);
        console.log(
          `    exposed name ${JSON.stringify(ax.name)}   (text-transform: ${dom.transform})`,
        );
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(`\n${found} name(s) differ from their source text by case alone.`);
