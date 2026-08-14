#!/usr/bin/env node
/*
  check-dist — the second half of `pnpm --filter @blocks-md/core build`.

  Core's exports map is the one in this workspace that cannot be eyeballed.
  Two reasons:

  1. It is a WILDCARD. `"./behaviors/*"` claims a subpath for every behavior
     module, so "does the file the map promises exist?" is not a question you
     can answer by reading the map — it is a question about whatever tsc just
     emitted. A behavior added to `src/` but excluded from the build (or a
     `rootDir` slip that nests `dist/behaviors/` one level deeper) publishes a
     map that resolves to nothing, and npm would take that tarball happily.

  2. Its `sideEffects` list is load-bearing and fails SILENTLY when wrong.
     DECISIONS #9: the list was the CSS glob alone, Rollup concluded every
     behavior module was pure, dropped the bare `import ".../behaviors/tabs"`
     whose entire point is the `customElements.define` at import time, and
     every tab set shipped served-only with no error anywhere. The paths in
     that list now name emitted `.js` — they have to, because that is what a
     bundler resolves through the exports map — which means they are one more
     thing that silently stops matching the source it describes.

  So: after every build, prove the map and the list against the tree on disk.
  Same contract as scripts/check-distribution.mjs at the repo root — collect
  every finding, name the file, print the fix, exit non-zero — and the same
  reason for existing (conventions §8: an invariant is a build error).

  WHAT IS DELIBERATELY NOT CHECKED

  - That `dist/` contains no file the exports map omits. `shared` and
    `scroll-region` are reachable through the wildcard and documented as
    reachable; a future internal-only module would be a legitimate orphan.
  - Anything about the CSS beyond existence. The stylesheets are not tsc
    inputs and are not copied into `dist` — `src/styles/*.css` is still the
    export target, still shipped by `files`, still byte-identical to what
    consumers imported before this build existed. Existence is the whole of
    what could regress here, and it is checked below.
*/

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const rel = (...parts) => join(pkgRoot, ...parts);

/* ------------------------------------------------------------------ report */

const problems = [];

/**
 * One finding: what is wrong, where, and what to do about it.
 *
 * @param {string} where  Repo-relative path of the file to open.
 * @param {string} what   The defect, in one sentence.
 * @param {string} fix    The correction, concretely.
 */
function fail(where, what, fix) {
  problems.push({ where, what, fix });
}

const manifest = JSON.parse(readFileSync(rel("package.json"), "utf8"));

/* ------------------------------------------------- the behaviors on disk */

/* The build's inputs. `.d.ts` is excluded because a hand-written declaration
   would not produce a `.js` beside it, and nothing in src/ is one today. */
const behaviorNames = readdirSync(rel("src/behaviors"))
  .filter((name) => name.endsWith(".ts") && !name.endsWith(".d.ts"))
  .map((name) => name.slice(0, -3))
  .sort();

if (behaviorNames.length === 0) {
  fail(
    "packages/core/src/behaviors/",
    "no behavior modules found, so every check below would pass vacuously.",
    "This directory is the build's only input. If it is genuinely empty, delete the ./behaviors/* export; otherwise restore the modules.",
  );
}

/* ------------------------------------------ every exports subpath resolves */

/**
 * Export targets, with the wildcard expanded once per behavior module, so a
 * missing emit is reported as the subpath a consumer would have written.
 *
 * @param {string} subpath  Key from the exports map, e.g. "./behaviors/*".
 * @param {string} target   Value from the map, e.g. "./dist/behaviors/*.js".
 * @returns {{subpath: string, target: string}[]}
 */
function expand(subpath, target) {
  if (!subpath.includes("*")) return [{ subpath, target }];
  return behaviorNames.map((name) => ({
    subpath: subpath.replace("*", name),
    target: target.replace("*", name),
  }));
}

for (const [subpath, value] of Object.entries(manifest.exports)) {
  /* A condition object ({types, default}) or a bare string — both are in the
     map today, and both are just one-or-more target paths to us. */
  const targets = typeof value === "string" ? { default: value } : value;

  for (const [condition, target] of Object.entries(targets)) {
    for (const expanded of expand(subpath, target)) {
      if (existsSync(rel(expanded.target))) continue;
      fail(
        "packages/core/package.json",
        `exports["${subpath}"] (${condition}) promises ${expanded.target}, which does not exist — "@blocks-md/core${expanded.subpath.slice(1)}" resolves to nothing.`,
        expanded.target.startsWith("./dist/")
          ? "Run `pnpm --filter @blocks-md/core build`. If it was just built, tsconfig.build.json is not emitting this module — check `include` and `rootDir`."
          : `Restore ${expanded.target}, or point the subpath at the file that replaced it.`,
      );
    }
  }
}

/* --------------------------------------- sideEffects names what registers */

/* Block comments are stripped first: every behavior explains its guarded
   registration in prose directly above it, and those paragraphs say
   "customElements.define" too. Matching the call form (a trailing paren)
   would be enough today, which is exactly the kind of "enough today" that
   turns into a silent miss later. */
const CALL = /customElements\s*\.\s*define\s*\(/;
const registering = behaviorNames
  .filter((name) => {
    const source = readFileSync(rel("src/behaviors", `${name}.ts`), "utf8");
    return CALL.test(source.replace(/\/\*[\s\S]*?\*\//g, ""));
  })
  .sort();

const declared = (manifest.sideEffects ?? [])
  .filter((entry) => entry.startsWith("./dist/behaviors/"))
  .map((entry) => entry.slice("./dist/behaviors/".length).replace(/\.js$/, ""))
  .sort();

for (const name of registering) {
  if (declared.includes(name)) continue;
  fail(
    "packages/core/package.json",
    `src/behaviors/${name}.ts registers a custom element at import time, but sideEffects does not list it — a bundler is told the module is pure and will drop \`import "@blocks-md/core/behaviors/${name}"\`, shipping the component with no script and no error (DECISIONS #9).`,
    `Add "./dist/behaviors/${name}.js" to sideEffects in packages/core/package.json.`,
  );
}

for (const name of declared) {
  if (registering.includes(name)) continue;
  fail(
    "packages/core/package.json",
    `sideEffects lists ./dist/behaviors/${name}.js, but src/behaviors/${name}.ts registers no custom element${behaviorNames.includes(name) ? "" : " (and no such module exists)"}.`,
    behaviorNames.includes(name)
      ? `Remove that entry: a behavior consumed by calling its export must stay out of sideEffects so unused code still tree-shakes (DECISIONS #9).`
      : `Remove that entry, or restore src/behaviors/${name}.ts.`,
  );
}

/* --------------------------------------------- files[] ships what is used */

for (const dir of ["dist", "src"]) {
  if (manifest.files.includes(dir)) continue;
  fail(
    "packages/core/package.json",
    `files[] omits "${dir}", so the published tarball would not contain it.`,
    dir === "src"
      ? `Add "src" — the three CSS subpaths export from src/styles/, and the emitted .d.ts.map/.js.map resolve into src/.`
      : `Add "dist" — every behaviors subpath exports from it.`,
  );
}

/* Emitted specifiers are checked for ALL publishable packages in section 5
   of scripts/check-distribution.mjs — this guard used to carry a copy, and
   two copies of one rule drift. */

/* ------------------------------------------------------------------ output */

if (problems.length === 0) {
  console.log(
    `check-dist: ${String(behaviorNames.length)} behavior modules emitted, ${String(Object.keys(manifest.exports).length)} export subpaths resolve, ${String(registering.length)} registrations declared side-effectful.`,
  );
  process.exit(0);
}

console.error(
  `check-dist: ${String(problems.length)} problem${problems.length === 1 ? "" : "s"}.\n`,
);

for (const problem of problems) {
  console.error(problem.where);
  console.error(`  ✗ ${problem.what}`);
  console.error(`    fix: ${problem.fix}\n`);
}

process.exit(1);
