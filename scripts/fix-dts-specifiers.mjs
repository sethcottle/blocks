#!/usr/bin/env node
/*
  Rewrite `.ts` relative specifiers to `.js` in emitted DECLARATION files.

  THE DEFECT THIS FIXES shipped in every publishable package and would have
  broken typechecking for every consumer of all four.

  Sources in this repo import each other as `./scroll-region.ts`, on purpose:
  the tests, the accessibility harness and the ratio audit all run the
  TypeScript directly under `node --experimental-strip-types`, which resolves
  the specifier literally. A `./scroll-region.js` specifier would not resolve
  to a file that exists, so the canonical TS-ESM convention is unavailable
  here.

  `rewriteRelativeImportExtensions` handles that for the JS emit — dist/*.js
  correctly says `./scroll-region.js`. It does NOT rewrite declaration output,
  and TypeScript 5.9 emits `import … from "./scroll-region.ts"` into the
  .d.ts. A consumer typechecking against that needs
  `allowImportingTsExtensions`, which itself requires `noEmit` or
  `emitDeclarationOnly` — so most consumers cannot turn it on, and the types
  simply fail to resolve.

  Nothing caught it: tsc is happy, biome is happy, `pnpm check` is happy, the
  playground resolves through source. It surfaced only when a guard started
  reading the emitted specifiers back (packages/core/scripts/check-dist.mjs,
  then section 5 of check-distribution.mjs, which verifies the result of this
  script for every package).

  Deliberately narrow: only `from "…"` / `import("…")` specifiers that are
  RELATIVE and end in `.ts`. A `.d.ts` specifier is left alone — nothing emits
  those and rewriting one would be a guess.

  Usage:  node scripts/fix-dts-specifiers.mjs <dist-dir>
*/

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dist = process.argv[2];
if (!dist) {
  console.error("usage: fix-dts-specifiers.mjs <dist-dir>");
  process.exit(2);
}
if (!existsSync(dist)) {
  console.error(`fix-dts-specifiers: ${dist} does not exist — run the build first.`);
  process.exit(1);
}

/* `(?<!\.d)` so a hand-written `./types.d.ts` specifier is never touched. */
const SPECIFIER = /(from\s*["']|import\(\s*["'])(\.[^"']*?)(?<!\.d)\.ts(["'])/g;

let files = 0;
let rewrites = 0;

const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(path);
      continue;
    }
    if (!entry.name.endsWith(".d.ts")) continue;

    const before = readFileSync(path, "utf8");
    const after = before.replace(SPECIFIER, (_, open, body, close) => {
      rewrites += 1;
      return `${open}${body}.js${close}`;
    });
    if (after === before) continue;
    writeFileSync(path, after);
    files += 1;
  }
};

walk(dist);
console.log(
  `fix-dts-specifiers: ${String(rewrites)} specifier(s) in ${String(files)} declaration file(s).`,
);
