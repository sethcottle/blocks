/*
  THE AUDIT RUNNER.

  Exit code 1 on any failure, so this can gate a commit the way the other
  guards in this repo do. It needs the playground BUILT and SERVED — the audit
  reads the shipped output, not a dev server's, because a dev server injects
  its own overlay markup and this harness would happily audit that.

    pnpm --filter @blocks-md/playground build
    pnpm --filter @blocks-md/playground preview    # or any static server
    pnpm --filter @blocks-md/a11y audit
*/

import { launch } from "puppeteer-core";
import { findChrome } from "./tree.ts";
import { runChecks } from "./harness.ts";
import { CHECKS } from "./checks.ts";

const BASE = process.env.BLOCKS_PLAYGROUND ?? "http://localhost:8123";

const browser = await launch({ executablePath: findChrome(), headless: true });
let failed = 0;
try {
  const results = await runChecks(browser, BASE, CHECKS);

  for (const r of results) {
    if (r.ok) {
      console.log(`  ok    ${r.check.page.padEnd(22)} ${r.check.claim}`);
      continue;
    }
    failed++;
    console.log(`\n  FAIL  ${r.check.page.padEnd(22)} ${r.check.claim}`);
    console.log(`        selector ${r.check.select}${r.check.nth ? ` [${r.check.nth}]` : ""}`);
    for (const p of r.problems) console.log(`        → ${p}`);
    if (r.actual) {
      console.log(
        `        computed: role=${JSON.stringify(r.actual.role)} name=${JSON.stringify(r.actual.name)}` +
          (Object.keys(r.actual.props).length ? `\n        props: ${JSON.stringify(r.actual.props)}` : ""),
      );
    }
  }

  console.log(
    `\n${results.length} claims checked against Chrome's computed accessibility tree — ` +
      `${results.length - failed} hold, ${failed} do not.`,
  );
  if (failed === 0) {
    console.log(
      "\nThis says the tree is right. It does not say a screen reader reads it\n" +
        "well — the support matrices stay unverified until a human runs the\n" +
        "named pairing (AGENTS.md, docs/at-testing.md).",
    );
  }
} finally {
  await browser.close();
}

process.exit(failed === 0 ? 0 : 1);
