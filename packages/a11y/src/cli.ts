/*
  THE AUDIT RUNNER.

  Exit code 1 on any failure, so this can gate a commit the way the other
  guards in this repo do. It needs the playground BUILT and SERVED — the audit
  reads the shipped output, not a dev server's, because a dev server injects
  its own overlay markup and this harness would happily audit that.

    pnpm --filter @blocks-md/playground build
    python3 -m http.server 8123 --directory apps/playground/dist &
    pnpm --filter @blocks-md/a11y run audit

  `run` is not optional in that last line: `pnpm --filter <pkg> audit` resolves
  to pnpm's own audit command, which fails on the recursive flag rather than
  running this file. CI (.github/workflows/ci.yml) uses the same three lines.
*/

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launch } from "puppeteer-core";
import { findCasingLeaks } from "./casing-check.ts";
import { CHECKS, COVERS } from "./checks.ts";
import { runChecks } from "./harness.ts";
import { findChrome } from "./tree.ts";

const BASE = process.env.BLOCKS_PLAYGROUND ?? "http://localhost:8123";

/** Every page the casing sweep visits — the demo pages, deduped from CHECKS. */
const PAGES = [...new Set(CHECKS.map((c) => c.page))].sort();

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
          (Object.keys(r.actual.props).length
            ? `\n        props: ${JSON.stringify(r.actual.props)}`
            : ""),
      );
    }
  }

  /*
    COVERAGE. A suite that only reports on what it happens to cover is how a
    component ships unaudited: everything is green and nothing says the new
    thing was never looked at. So the set of components with at least one
    check is asserted against the docs directory, and a gap is a failure.
  */
  const docs = join(fileURLToPath(new URL("../../../", import.meta.url)), "docs/components");
  const components = readdirSync(docs)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.slice(0, -3));
  const covered = new Set(
    CHECKS.flatMap((c) => COVERS[c.page] ?? [c.page.replace(/^\/|\/$/g, "")]),
  );
  const uncovered = components.filter((c) => !covered.has(c));

  console.log(
    `\n${results.length} claims checked against Chrome's computed accessibility tree — ` +
      `${results.length - failed} hold, ${failed} do not.`,
  );
  console.log(
    `${components.length - uncovered.length}/${components.length} components have at least one checked claim.`,
  );

  /*
    THE CASING SWEEP is a whole-repo assertion rather than a per-component
    check, because the defect is not something a component does wrong — it is
    a CSS declaration reaching a layer it has no business in, and it can
    reappear anywhere a label is styled. Checking it here means it cannot come
    back quietly; the guard in check-distribution stops the declaration, and
    this stops the effect.
  */
  const leaks = await findCasingLeaks(browser, BASE, PAGES);
  if (leaks.length === 0) {
    console.log(
      "  ok    (all pages)          no accessible name differs from its source text by case alone",
    );
  } else {
    failed += leaks.length;
    console.log(
      `\n  FAIL  ${leaks.length} accessible name(s) differ from their source text by case alone:`,
    );
    for (const l of leaks.slice(0, 12)) {
      console.log(
        `        ${l.page} ${l.part}: ${JSON.stringify(l.source)} reaches the platform as ${JSON.stringify(l.exposed)} (text-transform: ${l.transform})`,
      );
    }
    if (leaks.length > 12) console.log(`        …and ${leaks.length - 12} more`);
    console.log("        Chrome computes names AND StaticText runs from RENDERED text.");
    console.log("        Route the casing through var(--blocks-label-transform, none).");
  }

  if (uncovered.length > 0) {
    failed += uncovered.length;
    console.log(`\n  FAIL  no claim is checked for: ${uncovered.join(", ")}`);
    console.log("        Add one to src/checks.ts, written from the component doc's");
    console.log("        a11y_summary — not from its source, and not from a screenshot.");
  }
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
