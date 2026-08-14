/*
  THE CASING SWEEP.

  `text-transform` is not a purely visual declaration. Chrome computes
  accessible NAMES and StaticText runs from RENDERED text, which has already
  been through the transform — so a label whose source says "Note" reaches the
  platform as "NOTE", and a breadcrumb reading "Instrument landing systems"
  reaches it as "INSTRUMENT LANDING SYSTEMS".

  The signature is exact: same letters, different case. A name that differs
  from its source by MORE than case came from somewhere else — an aria-label,
  a describedby chain — and is not this defect.

  This is a repo-wide sweep rather than a per-component check because the
  defect is not something a component does wrong. It is a declaration reaching
  a layer it has no business in, and it can reappear anywhere a label is
  styled. check-distribution stops the declaration; this stops the effect.
*/

import type { Browser } from "puppeteer-core";
import { axFor, queryAll } from "./session.ts";

export interface CasingLeak {
  page: string;
  part: string;
  source: string;
  exposed: string;
  transform: string;
}

export async function findCasingLeaks(
  browser: Browser,
  base: string,
  pages: string[],
): Promise<CasingLeak[]> {
  const leaks: CasingLeak[] = [];

  for (const path of pages) {
    const page = await browser.newPage();
    try {
      await page.goto(base + path, { waitUntil: "networkidle0" });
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

        if (!dom.text || ax.name === dom.text) continue;
        if (ax.name.toLowerCase() !== dom.text.toLowerCase()) continue;

        const key = `${dom.part}:${ax.name}`;
        if (seen.has(key)) continue;
        seen.add(key);
        leaks.push({
          page: path,
          part: dom.part,
          source: dom.text,
          exposed: ax.name,
          transform: dom.transform,
        });
      }
    } finally {
      await page.close();
    }
  }
  return leaks;
}
