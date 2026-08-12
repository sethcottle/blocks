#!/usr/bin/env node
/*
  check-distribution — the kit's build-error philosophy, applied one level up
  from the components.

  Every component in blocks refuses to build when an accessibility invariant
  is broken (conventions §8, AGENTS.md non-negotiable 6). Nothing did the
  same for the surface a consumer actually meets first: the registry index,
  the 26 item documents, the 26 canonical docs and llms.txt. Those four have
  to agree — an item whose files[].path moved installs nothing, a doc missing
  its Theming section breaks the promise conventions §9 makes, an llms.txt
  description that drifted from its frontmatter makes the index that agents
  read disagree with the file they fetch — and until this script existed,
  nothing checked any of it. The 2026-08-11 systems review found sixteen such
  drifts in a shipped tree; every one of them is a check below.

  DESIGN NOTES

  - EVERY finding is collected and printed, not thrown at the first one. This
    runs in CI and in a terminal; a person fixing drift wants the whole list,
    once, not a fifteen-round game.
  - Every message names the file and prints the fix, the same contract the
    component guards hold themselves to (conventions §8).
  - No dependencies, no build step, no network: plain Node over files already
    in the repository. It runs in well under a second, which is what makes it
    affordable as a blocking step.
  - Deliberately NOT a schema validator. `registry.json` already declares
    `$schema`; what an editor cannot check is whether the four surfaces agree
    with each other, and that is all this does.

  WHAT IS DELIBERATELY NOT CHECKED

  - Props tables against the Astro `Props` interfaces. Doing it reliably
    means parsing TypeScript: the interfaces reference imported types
    (`VideoTrack`, `EmbedProvider`), several docs table a second interface
    under the first, prose.md documents three components in one file, and a
    regex approximation would either miss real drift or refuse correct docs.
    A guard that cries wolf gets switched off, so this one does not exist;
    the props tables are verified by review.
  - The literal case of table headers (`| Name |` vs `| name |`). The column
    SET is checked, case-insensitively — conventions §9 specifies the columns
    and not their typography.
*/

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const rel = (...parts) => join(root, ...parts);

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

/* ------------------------------------------------------------------ helpers */

/** Sorted-key JSON, so two documents that differ only in key order compare
    equal. Array order is preserved — `files` order is meaningful. */
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  }
  return value;
}

function readJson(path) {
  return JSON.parse(readFileSync(rel(path), "utf8"));
}

/**
 * The first place two documents differ, as a readable path
 * (`files[2].type`), or null when they are equal.
 *
 * Named rather than merely detected: "these two disagree" sends somebody to
 * diff 40 lines of JSON, and the whole point of a guard message is that it
 * says where to look (conventions §8).
 */
function firstDifference(left, right, path = "") {
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right)) return path || "(root)";
    if (left.length !== right.length)
      return `${path} (${left.length} entries against ${right.length})`;
    for (let i = 0; i < left.length; i += 1) {
      const found = firstDifference(left[i], right[i], `${path}[${i}]`);
      if (found !== null) return found;
    }
    return null;
  }

  if (left && right && typeof left === "object" && typeof right === "object") {
    const keys = [...new Set([...Object.keys(left), ...Object.keys(right)])].sort();
    for (const key of keys) {
      if (!(key in left)) return `${path ? `${path}.` : ""}${key} (missing from the item file)`;
      if (!(key in right)) return `${path ? `${path}.` : ""}${key} (missing from the index)`;
      const found = firstDifference(left[key], right[key], `${path ? `${path}.` : ""}${key}`);
      if (found !== null) return found;
    }
    return null;
  }

  return left === right ? null : path || "(root)";
}

/**
 * YAML frontmatter, read as the flat `key: value` map every doc in this repo
 * actually uses. Not a YAML parser on purpose: the moment a doc needs nested
 * frontmatter, this should become one rather than pretend.
 */
function frontmatter(text) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!match) return null;

  const out = {};
  for (const line of match[1].split("\n")) {
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim();
    let value = line.slice(colon + 1).trim();
    /* Quoted only where a value starts with a character YAML would choke on
       — "@blocks-md/core" — so unquoting is the whole of the parsing. */
    if (/^".*"$/.test(value) || /^'.*'$/.test(value)) value = value.slice(1, -1);
    out[key] = value;
  }
  return out;
}

/** Every `## ` heading, in order. */
function sections(text) {
  return [...text.matchAll(/^## (.+)$/gm)].map((hit) => hit[1].trim());
}

const DOC_SECTIONS = [
  "Install",
  "Usage",
  "Props",
  "Anatomy",
  "Theming",
  "Accessibility",
  "Anti-patterns",
];

const DOC_KEYS = ["name", "title", "description", "category", "a11y_summary"];
const CATEGORIES = ["content", "media", "navigation", "utility"];

/* ------------------------------------------------------------------ inputs */

const registry = readJson("registry/registry.json");
const itemFiles = readdirSync(rel("registry/items"))
  .filter((name) => name.endsWith(".json"))
  .map((name) => name.replace(/\.json$/, ""))
  .sort();

const componentDocs = readdirSync(rel("docs/components"))
  .filter((name) => name.endsWith(".md"))
  .map((name) => name.replace(/\.md$/, ""))
  .sort();

const packageDocs = readdirSync(rel("docs/packages"))
  .filter((name) => name.endsWith(".md"))
  .map((name) => name.replace(/\.md$/, ""))
  .sort();

const llms = readFileSync(rel("llms.txt"), "utf8");

/* ================================================================== 1. registry
   The index and the item documents are two spellings of one fact. The CLI
   reads whichever the consumer's registry URL resolves to, so a difference
   between them is a component that installs differently depending on how it
   was asked for. */

const indexNames = registry.items.map((item) => item.name);

for (const name of indexNames) {
  if (itemFiles.includes(name)) continue;
  fail(
    "registry/registry.json",
    `the index lists "${name}", and registry/items/${name}.json does not exist.`,
    `Add registry/items/${name}.json, or remove the entry from the index.`,
  );
}

for (const name of itemFiles) {
  if (indexNames.includes(name)) continue;
  fail(
    `registry/items/${name}.json`,
    "this item is not listed in the registry index, so nothing can install it.",
    "Add the item to registry/registry.json's items array, in alphabetical position.",
  );
}

const sortedNames = [...indexNames].sort();
if (JSON.stringify(indexNames) !== JSON.stringify(sortedNames)) {
  const firstWrong = indexNames.findIndex((name, i) => name !== sortedNames[i]);
  fail(
    "registry/registry.json",
    `items are not in alphabetical order (first difference at index ${firstWrong}: "${indexNames[firstWrong]}" where "${sortedNames[firstWrong]}" was expected).`,
    "Sort the items array by name. Alphabetical order is what makes a 26-item diff readable.",
  );
}

for (const item of registry.items) {
  const file = `registry/items/${item.name}.json`;
  if (!existsSync(rel(file))) continue;

  const stored = readJson(file);
  const { $schema, ...rest } = stored;

  if (stored.name !== item.name) {
    fail(
      file,
      `this file is named for "${item.name}" and declares name "${stored.name}".`,
      `Set "name": "${item.name}", or rename the file.`,
    );
  }

  const difference = firstDifference(canonical(rest), canonical(item));
  if (difference !== null) {
    fail(
      file,
      `this item and its entry in registry/registry.json have drifted apart at ${difference}.`,
      "Make them identical (compared field by field, ignoring $schema). The index is what a registry URL serves; the item file is what the docs and the MCP payload are written from, and a consumer must get the same component either way.",
    );
  }

  /* The remaining checks read the ITEM FILE, not the index entry, because the
     message names the item file and a message that names one document while
     checking another is how a fix goes to the wrong place. The two are held
     identical by the check above, so nothing escapes: a field that is right
     here and wrong in the index is reported as drift, with the field named. */

  if (stored.type !== "registry:component") {
    fail(
      file,
      `type is "${stored.type}"; every item in this kit is a component.`,
      'Set "type": "registry:component".',
    );
  }

  if (!Array.isArray(stored.dependencies) || !stored.dependencies.includes("@blocks-md/core")) {
    fail(
      file,
      "this item does not declare @blocks-md/core as a dependency.",
      'Add "dependencies": ["@blocks-md/core"] — every skin consumes the token layer, and most consume a behavior.',
    );
  }

  for (const category of stored.categories ?? []) {
    if (CATEGORIES.includes(category)) continue;
    fail(
      file,
      `"${category}" is not a registry category.`,
      `Use one or more of: ${CATEGORIES.join(", ")} (conventions §9).`,
    );
  }

  if (!(stored.docs ?? "").includes(`docs/components/${item.name}.md`)) {
    fail(
      file,
      "the docs field never names the canonical doc.",
      `End it with "Full doc: docs/components/${item.name}.md." — this string is the agent-facing payload the shadcn MCP server surfaces at install time, and a pointer to "the component doc" is not a path anything can open.`,
    );
  }

  for (const entry of stored.files ?? []) {
    if (!existsSync(rel(entry.path))) {
      fail(
        file,
        `files[] points at ${entry.path}, which does not exist.`,
        "Fix the path or drop the entry — the CLI copies exactly this list, so a wrong path installs a component with a hole in it.",
      );
    }

    const expected = entry.path.endsWith(".astro") ? "registry:component" : "registry:file";
    if (entry.type !== expected) {
      fail(
        file,
        `${entry.path} is typed "${entry.type}" where the kit types it "${expected}".`,
        `Set "type": "${expected}". Every .astro file is registry:component and everything travelling with it (css, ts) is registry:file; a consumer routing on type — which the v0 flow does — sees a stylesheet claiming to be a component.`,
      );
    }

    const target = entry.target ?? "";
    if (!target.startsWith(`src/components/blocks/${item.name}/`)) {
      fail(
        file,
        `${entry.path} has target "${target}", which is not under src/components/blocks/${item.name}/.`,
        `Set the target to src/components/blocks/${item.name}/<file>. All 26 items agree on that layout, and the docs' manual-install path names it.`,
      );
    }
  }
}

/* ================================================================== 2. docs
   One canonical doc per component (conventions §9), feeding the docs site,
   llms.txt, the registry docs field and the future MCP server. */

for (const name of indexNames) {
  if (componentDocs.includes(name)) continue;
  fail(
    `docs/components/${name}.md`,
    "this component ships in the registry and has no canonical doc.",
    "Write it — conventions §9 lists the required sections and frontmatter.",
  );
}

for (const name of componentDocs) {
  if (indexNames.includes(name)) continue;
  fail(
    `docs/components/${name}.md`,
    "this doc has no registry item, so nothing it documents can be installed.",
    "Add registry/items/<name>.json and the index entry, or remove the doc.",
  );
}

for (const name of componentDocs) {
  const path = `docs/components/${name}.md`;
  const text = readFileSync(rel(path), "utf8");
  const meta = frontmatter(text);

  if (!meta) {
    fail(path, "this doc has no frontmatter.", `Add the five keys: ${DOC_KEYS.join(", ")}.`);
    continue;
  }

  for (const key of DOC_KEYS) {
    if ((meta[key] ?? "").trim() !== "") continue;
    fail(
      path,
      `frontmatter key "${key}" is missing or empty.`,
      "All five keys are required (conventions §9); description and a11y_summary are what an agent reads in an index, so an empty one is worse than a long one.",
    );
  }

  if (meta.name !== name) {
    fail(
      path,
      `frontmatter name is "${meta.name}" in a file called ${name}.md.`,
      `Set name: ${name} — the registry item, the doc filename and this key are one identifier.`,
    );
  }

  if (meta.category && !CATEGORIES.includes(meta.category)) {
    fail(
      path,
      `category "${meta.category}" is not one of the kit's categories.`,
      `Use one of: ${CATEGORIES.join(", ")}.`,
    );
  }

  const heads = sections(text);
  for (const required of DOC_SECTIONS) {
    if (heads.some((head) => head === required || head.startsWith(`${required} `))) continue;
    fail(
      path,
      `the "${required}" section is missing.`,
      `Conventions §9 requires all seven: ${DOC_SECTIONS.join(", ")}. Found: ${heads.join(", ") || "(none)"}.`,
    );
  }

  if (!text.includes("not yet verified")) {
    fail(
      path,
      "the Accessibility section has no support-matrix placeholder.",
      'Every AT/browser row reads "not yet verified" until a human has run that pairing (AGENTS.md). Claiming support nobody tested is the one documentation defect that costs a reader something real.',
    );
  }

  const install = /## Install\n([\s\S]*?)(?=\n## )/.exec(text)?.[1] ?? "";

  if (!install.includes(`npx shadcn@latest add @blocks/${name}`)) {
    fail(
      path,
      "the Install section does not print the registry command for this component.",
      `Print \`npx shadcn@latest add @blocks/${name}\` (conventions §9), and keep the item name identical to the frontmatter name.`,
    );
  }

  if (!install.includes("packages/core.md#installing-components-from-the-registry")) {
    fail(
      path,
      "the Install section prints the registry command without pointing at the registry's status.",
      "The @blocks namespace has to be registered in the consumer's components.json and is not hosted yet, so an unqualified command sends a reader (or an agent) into an unresolvable install. Link to docs/packages/core.md#installing-components-from-the-registry beside the command, as every other doc does.",
    );
  }

  const item = registry.items.find((entry) => entry.name === name);
  if (item && item.title !== meta.title) {
    fail(
      path,
      `the registry item's title ("${item.title}") and this doc's frontmatter title ("${meta.title}") disagree.`,
      "Make them identical — they are the same name, printed in two places a consumer sees.",
    );
  }

  if (item && meta.category && !(item.categories ?? []).includes(meta.category)) {
    fail(
      `registry/items/${name}.json`,
      `categories ${JSON.stringify(item.categories ?? [])} do not include the doc's category "${meta.category}".`,
      "The doc's category must appear in the item's categories; the item may list more.",
    );
  }

  const props = /## Props\n([\s\S]*?)(?=\n## )/.exec(text)?.[1] ?? "";
  const header = /\|([^\n]*)\|\n\|[\s:|-]+\|/.exec(props)?.[1] ?? "";
  const columns = header
    .split("|")
    .map((cell) => cell.trim().toLowerCase())
    .filter(Boolean);

  if (columns.length > 0) {
    for (const column of ["name", "type", "default", "description"]) {
      if (columns.includes(column)) continue;
      fail(
        path,
        `the Props table has no "${column}" column (found: ${columns.join(", ")}).`,
        "Conventions §9: name / type / default / description. Case is yours; the columns are not.",
      );
    }
  } else if (!/no props|zero props|takes no/i.test(props)) {
    fail(
      path,
      "the Props section has no table.",
      "Table the props (name / type / default / description), or say in words that the component takes none.",
    );
  }

  /* Every themeable element carries data-blocks-part (conventions §5), and
     the doc is where a themer looks the name up. A part that ships without
     appearing in its doc is a part nobody can find — so they style the
     internal class instead, which is the coupling the attribute exists to
     prevent. */
  const dir = rel("registry/src/astro", name);
  if (existsSync(dir)) {
    const parts = new Set();
    for (const astro of readdirSync(dir).filter((file) => file.endsWith(".astro"))) {
      const source = readFileSync(join(dir, astro), "utf8");
      for (const hit of source.matchAll(/data-blocks-part\s*=\s*"([^"{}]+)"/g)) {
        parts.add(hit[1]);
      }
    }
    for (const part of [...parts].sort()) {
      if (text.includes(part)) continue;
      fail(
        path,
        `data-blocks-part="${part}" ships in the component and is never mentioned in the doc.`,
        "Print it in the Anatomy tree beside its element. A themer who cannot find the part name styles the internal class instead — exactly the coupling the attribute exists to prevent.",
      );
    }
  }
}

/* ================================================================ 3. packages
   Package docs use the same frontmatter shape as component docs, minus the
   component-only sections. `category: package` — one key, one spelling, or a
   generator reading one produces nothing for the other. */

for (const name of packageDocs) {
  const path = `docs/packages/${name}.md`;
  const text = readFileSync(rel(path), "utf8");
  const meta = frontmatter(text);

  if (!meta) {
    fail(path, "this package doc has no frontmatter.", `Add: ${DOC_KEYS.join(", ")}.`);
    continue;
  }

  for (const key of DOC_KEYS) {
    if ((meta[key] ?? "").trim() !== "") continue;
    fail(path, `frontmatter key "${key}" is missing or empty.`, "All five keys are required.");
  }

  if (meta.name !== name) {
    fail(
      path,
      `frontmatter name is "${meta.name}" in a file called ${name}.md.`,
      `Set name: ${name}.`,
    );
  }

  if (meta.category !== "package") {
    fail(
      path,
      `category is "${meta.category ?? "(missing)"}".`,
      'Set category: package. An earlier draft used a "kind" key here; any generator reading one produces nothing for the other side.',
    );
  }

  if (!existsSync(rel("packages", name))) {
    fail(
      path,
      `there is no packages/${name}/ in the workspace.`,
      "Name the doc for the package directory, or remove the doc.",
    );
  }
}

for (const name of readdirSync(rel("packages"))) {
  if (packageDocs.includes(name)) continue;
  /*
    The doc requirement is about DISTRIBUTION: a package doc is what llms.txt,
    the docs site and any agent read before installing something. A package
    marked private is never published, so there is nothing for a consumer to
    read and a doc in that shape would describe an install that cannot happen.
    Private packages are internal tooling — packages/a11y is the audit harness
    — and they are documented where they are used, not in docs/packages.
  */
  const manifest = JSON.parse(readFileSync(rel("packages", name, "package.json"), "utf8"));
  if (manifest.private === true) continue;
  fail(
    `docs/packages/${name}.md`,
    `packages/${name} ships and has no package doc.`,
    "Write one in the shape of the others — it is what llms.txt, the docs site and any agent read.",
  );
}

/* ================================================================= 4. llms.txt
   The machine-readable index. An agent follows this list and never opens the
   directory, so anything missing from it does not exist, and any description
   that drifted from its frontmatter makes the index disagree with the file
   it points at. */

/** One `- [Title](url): description Today: …` line. */
function llmsEntries(kind) {
  const pattern = new RegExp(
    `^- \\[([^\\]]+)\\]\\(https://blocks\\.md/${kind}/([a-z0-9-]+)\\.md\\): ([\\s\\S]*?)(?= Today: |\\n)`,
    "gm",
  );
  return new Map(
    [...llms.matchAll(pattern)].map((hit) => [hit[2], { title: hit[1], description: hit[3] }]),
  );
}

for (const [kind, names, dir] of [
  ["components", componentDocs, "docs/components"],
  ["packages", packageDocs, "docs/packages"],
]) {
  const entries = llmsEntries(kind);

  for (const name of names) {
    const meta = frontmatter(readFileSync(rel(dir, `${name}.md`), "utf8")) ?? {};
    const entry = entries.get(name);

    if (!entry) {
      fail(
        "llms.txt",
        `${dir}/${name}.md has no entry under ## ${kind === "components" ? "Components" : "Packages"}.`,
        `Add: - [${meta.title ?? name}](https://blocks.md/${kind}/${name}.md): ${meta.description ?? "…"} Today: https://raw.githubusercontent.com/sethcottle/blocks/main/${dir}/${name}.md`,
      );
      continue;
    }

    if (entry.title !== meta.title) {
      fail(
        "llms.txt",
        `the ${name} entry's title is "${entry.title}" where ${dir}/${name}.md declares "${meta.title}".`,
        `Write [${meta.title}] — llms.txt mirrors the frontmatter and must not paraphrase it.`,
      );
    }

    if (entry.description !== meta.description) {
      fail(
        "llms.txt",
        `the ${name} entry's description differs from the frontmatter in ${dir}/${name}.md.`,
        `Replace it with the frontmatter description, verbatim: ${meta.description}`,
      );
    }
  }

  for (const name of entries.keys()) {
    if (names.includes(name)) continue;
    fail(
      "llms.txt",
      `there is an entry for ${kind}/${name}, and ${dir}/${name}.md does not exist.`,
      "Remove the entry, or write the doc it promises.",
    );
  }
}

/* ------------------------------------------------------------------ output */

/* ========================================================= 4. label casing
   `text-transform` is not a purely visual declaration: Chrome computes both
   accessible NAMES and StaticText runs from rendered text, so an uppercased
   "Note" reaches the platform as "NOTE" and no attribute can rename a text
   run (packages/a11y/src/casing.ts measures it; DECISIONS 24).

   The kit shipped that leak in eleven components while four places in the
   repo asserted it was cosmetic, which is exactly the kind of claim a guard
   exists to stop from coming back. Casing goes through the token, so a
   consumer who wants the old presentation sets one line and owns the
   consequence knowingly. */

for (const file of readdirSync(rel("registry/src/astro"))) {
  const dir = rel("registry/src/astro", file);
  for (const sheet of readdirSync(dir).filter((f) => f.endsWith(".css"))) {
    const css = readFileSync(rel("registry/src/astro", file, sheet), "utf8");
    for (const [index, line] of css.split("\n").entries()) {
      /* Only DECLARATIONS — a comment discussing the transform is how the
         reasoning is recorded and must stay writable. */
      const match = /^\s*text-transform:\s*(uppercase|capitalize|lowercase)\s*;/.exec(line);
      if (!match) continue;
      fail(
        `registry/src/astro/${file}/${sheet}:${String(index + 1)}`,
        `text-transform: ${match[1]} is declared directly.`,
        "Route it through var(--blocks-label-transform, none). A transform changes the text the accessibility tree computes from, so it is a semantic choice with a visual side effect, not the other way round.",
      );
    }
  }
}

if (problems.length === 0) {
  console.log(
    `check-distribution: ${String(registry.items.length)} registry items, ${String(componentDocs.length)} component docs, ${String(packageDocs.length)} package docs — consistent.`,
  );
  process.exit(0);
}

const byFile = new Map();
for (const problem of problems) {
  const list = byFile.get(problem.where) ?? [];
  list.push(problem);
  byFile.set(problem.where, list);
}

console.error(
  `check-distribution: ${String(problems.length)} problem${problems.length === 1 ? "" : "s"} across ${String(byFile.size)} file${byFile.size === 1 ? "" : "s"}.\n`,
);

for (const [file, list] of [...byFile.entries()].sort()) {
  console.error(file);
  for (const problem of list) {
    console.error(`  ✗ ${problem.what}`);
    console.error(`    fix: ${problem.fix}\n`);
  }
}

process.exit(1);
