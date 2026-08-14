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

  /*
    NO FRAMEWORK SUFFIX IN AN ITEM NAME (DECISIONS 30).

    Frameworks are separated by REGISTRY, not by item name: registry.json and
    registry-react.json, namespaced by the consumer as @blocks and
    @blocks-react, each carrying an item called `tabs`. A `tabs-react` would
    work exactly as well on the day it was added and be permanent the day
    after — an item name is the install command a reader types and the folder
    their files land in, so renaming one after anybody has installed it is a
    breaking change to their working tree.

    Deliberately FIRST in this loop, above the `continue` for a missing item
    file. Written below it, the check never ran: the first thing a bad item
    trips is another rule that bails out, and a suffixed name arrives with
    exactly that kind of company. Found by adding a `tabs-react` on purpose and
    watching four other guards fire while this one stayed silent.
  */
  if (/-(react|vue|svelte|solid|astro|angular|preact)$/.test(item.name)) {
    fail(
      file,
      `"${item.name}" carries a framework suffix.`,
      "Frameworks are separated by registry, not by item name — put the skin in registry-react.json (or its equivalent) as an item with the bare name, so the install command and the folder it writes to never encode a framework. See DECISIONS 30.",
    );
  }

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

/*
  Every data-blocks-part the kit emits anywhere: the 26 skins plus the core
  behaviors that stamp parts at runtime. Collected once — the docs check reads
  it to tell "this doc names another component's part" (fine) from "this part
  does not exist" (a stale doc entry).
*/
const KIT_PARTS = new Set();

/*
  Three spellings, because the kit emits parts three ways and a regex that
  knows one of them under-reports silently:

    data-blocks-part="x"                     an attribute in a skin
    "data-blocks-part": "x"                  a key in a spread attributes
                                             object (ProsePre.astro does this)
    setAttribute("data-blocks-part", "x")    a behavior stamping at runtime
    setProperty(node, "data-blocks-part", "x")  a rehype plugin building hast

  The last of those means packages/rehype is a source of parts too: the
  markdown pipeline writes the same markup the skins do.
*/
const PART_FORMS =
  /data-blocks-part\s*(?:=|:)\s*"([^"{}]+)"|(?:setAttribute|setProperty)\([^)]*?"data-blocks-part"\s*,\s*"([^"]+)"/g;

const collectParts = (source) => {
  for (const hit of source.matchAll(PART_FORMS)) KIT_PARTS.add(hit[1] ?? hit[2]);
};

/*
  AND A FOURTH FORM THIS DELIBERATELY DOES NOT TRY TO PARSE.

  narration.ts creates parts through a helper — `buildPill("blocks-narration__speed",
  "narration-speed")` — so the name is an argument, not an attribute. There is
  no end to that pattern: the next behavior can wrap the helper in another
  helper, and a regex chasing each one is how a guard starts reporting
  nonsense.

  So inside behavior and plugin modules only, any string literal SHAPED like a
  part name counts. That over-approximates — a same-shaped string used for
  something else joins the vocabulary — and over-approximation here is the
  safe direction: this set is only ever used to decide that a documented part
  is real, so a spurious entry weakens detection and never fails a correct
  doc. The forward rule, which is exact, is what keeps real parts documented.
*/
const collectPartish = (source) => {
  for (const hit of source.matchAll(/"([a-z][a-z0-9]*(?:-[a-z0-9]+)+)"/g)) {
    if (componentDocs.some((component) => hit[1].startsWith(`${component}-`))) {
      KIT_PARTS.add(hit[1]);
    }
  }
};

for (const component of readdirSync(rel("registry/src/astro"))) {
  const dir = rel("registry/src/astro", component);
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".astro"))) {
    collectParts(readFileSync(join(dir, file), "utf8"));
  }
}
for (const file of readdirSync(rel("packages/core/src/behaviors")).filter((n) =>
  n.endsWith(".ts"),
)) {
  const source = readFileSync(rel("packages/core/src/behaviors", file), "utf8");
  collectParts(source);
  collectPartish(source);
}
for (const file of readdirSync(rel("packages/rehype/src")).filter((n) => n.endsWith(".ts"))) {
  const source = readFileSync(rel("packages/rehype/src", file), "utf8");
  collectParts(source);
  collectPartish(source);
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
    /*
      THE SKIN IS ONLY HALF THE MARKUP. Most of this kit's parts are stamped
      at runtime by a behavior in @blocks-md/core, not written in the .astro —
      tabs builds its whole tablist from panel headings, narration builds its
      transport, the lightbox builds its dialog. Scanning only .astro files
      sees 56 fewer parts than ship.

      That was harmless for the rule below, which under-reports. It is not
      harmless for the reverse rule further down, which would call every one
      of those documented-but-unseen parts a stale doc entry — a guard firing
      on 56 correct docs is a guard nobody runs twice.

      Which behaviors to read is derived, not guessed: each skin declares its
      own with `import "@blocks-md/core/behaviors/<name>"`.
    */
    const behaviors = new Set();
    for (const astro of readdirSync(dir).filter((file) => file.endsWith(".astro"))) {
      const source = readFileSync(join(dir, astro), "utf8");
      for (const hit of source.matchAll(/data-blocks-part\s*=\s*"([^"{}]+)"/g)) {
        parts.add(hit[1]);
      }
      for (const hit of source.matchAll(/@blocks-md\/core\/behaviors\/([a-z-]+)/g)) {
        behaviors.add(hit[1]);
      }
    }
    for (const behavior of behaviors) {
      const module = rel("packages/core/src/behaviors", `${behavior}.ts`);
      if (!existsSync(module)) continue;
      for (const hit of readFileSync(module, "utf8").matchAll(
        /data-blocks-part\s*=\s*"([^"{}]+)"|setAttribute\(\s*"data-blocks-part"\s*,\s*"([^"]+)"/g,
      )) {
        parts.add(hit[1] ?? hit[2]);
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

    /*
      AND THE OTHER DIRECTION, which this check was missing for its whole life.

      The rule above catches a part that ships and is undocumented. Nothing
      caught a part that is DOCUMENTED and no longer ships, so when
      product-card stopped rendering its disclosure (DECISIONS 27) the anatomy
      tree kept listing `product-card-disclosure`, the hand-written HTML
      example kept printing the element, and this script stayed green. A
      themer following that doc writes a selector that matches nothing, and an
      agent copying the example emits markup the component does not.

      One-way checks were the theme of the week: section 6 exists because
      nothing read an emitted import back, and the casing claims in DECISIONS
      24 survived for the same reason. A guard that only asks "is everything
      real documented?" is half a guard.

      Scoped to the Anatomy section, and within it to the two notations that
      actually denote a part: a `[bracketed]` name, and an explicit
      `data-blocks-part="…"` (video.md writes them that way). Part names also
      appear in prose and in CSS examples, and treating those as claims would
      fail a doc for DISCUSSING a part it correctly removed.

      A bracketed token only counts when a component name is a prefix of it,
      because the anatomy trees bracket HTML attributes in the same position —
      `video.blocks-video__media [controls]`, `p.blocks-visually-hidden [id]`.
      Both of those were flagged by the first version of this rule, which is
      how a guard starts crying wolf and ends up switched off (this file's own
      header says so).
    */
    const anatomy = /## Anatomy\n([\s\S]*?)(?=\n## |$)/.exec(text);
    if (anatomy) {
      const isPartName = (token) =>
        componentDocs.some((component) => token.startsWith(`${component}-`));
      const documented = new Set([
        ...[...anatomy[1].matchAll(/\[([a-z][a-z0-9-]*)\]/g)]
          .map((hit) => hit[1])
          .filter(isPartName),
        ...[...anatomy[1].matchAll(/data-blocks-part\s*=\s*"([^"{}]+)"/g)].map((hit) => hit[1]),
      ]);
      /*
        Checked against the WHOLE KIT's part vocabulary, not this component's.
        Docs legitimately name other components' parts — gallery's anatomy
        shows the Figure it composes, prose.md documents three components —
        and scoping this to one directory failed six correct docs for it.

        That makes the rule weaker than it looks, and deliberately so: what it
        catches is a part that exists NOWHERE, which is exactly the case that
        went undetected (product-card-disclosure, documented for the length of
        one commit after the element was deleted). A part that moved between
        components is caught by the forward rule at the destination.
      */
      for (const part of [...documented].sort()) {
        if (KIT_PARTS.has(part)) continue;
        fail(
          path,
          `the Anatomy tree lists [${part}], and nothing in the kit emits it.`,
          `Remove it, or restore the element. A documented part that does not ship is a selector a themer writes that matches nothing, and markup an agent copies that the component never renders.`,
        );
      }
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

/* ========================================================= 5. label casing
   `text-transform` is not a purely visual declaration: Chrome computes both
   accessible NAMES and StaticText runs from rendered text, so an uppercased
   "Note" reaches the platform as "NOTE" and no attribute can rename a text
   run (packages/a11y/src/casing.ts measures it; DECISIONS 24).

   The kit shipped that leak in ten components while four places in the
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

/* ================================================================== 6. exports
   An `exports` map is a promise about files in a tarball that does not exist
   yet, and nothing in this repository was checking that the promise can be
   kept. `tsc` typechecks source and never reads the manifest. `pnpm build`
   emits without asking what the manifest points at. The playground resolves
   the four packages through pnpm's workspace symlink, which lands in the
   package DIRECTORY — where `files` does not apply and a stale `dist/` from
   some earlier build is sitting right there — so the app proves nothing about
   the tarball. The first run that would notice a wrong target is `npm i` in a
   stranger's project, after publish, and a published version cannot be
   replaced.

   Two ways an export goes wrong, both checked here:

   1. The target does not exist. Either it was never built, or the path is
      stale — a file renamed in `src` with the manifest left behind.
   2. The target exists and is not in `files`, so it is real in the repo and
      absent from the tarball. This is the nastier one: everything local
      works, every test passes, and the consumer gets ERR_MODULE_NOT_FOUND.

   HOW EXISTENCE IS DECIDED: by opening the file the consumer will resolve.

   This paragraph used to describe the opposite, and the description outlived
   the code by one commit. All four packages compile now (DECISIONS 28), so
   the guard once inferred a SOURCE behind each target — strip outDir, swap
   the extension, prepend rootDir — and checked that instead, because this
   step ran in a CI that never built. Two real defects came out of the
   indirection: it ignored the build config's include/exclude, and its
   extension mapping did the opposite of its own comment.

   ci.yml runs `pnpm build` before this script, so the direct check is
   available and is what runs. A tree with no `dist/` fails here with a
   message naming `pnpm build`, which is the honest answer rather than a
   guess at what a build would have produced.

   NOT CHECKED HERE: condition ORDER within a subpath (Node takes the first
   match, so a "default" above "types" is a real defect) — it needs a model of
   which conditions a consumer sets, and all four maps are currently two
   entries long. Root-level `main`/`types` are not walked separately because
   in every manifest here they name a path the exports map already names; the
   day one of them diverges, add it. */

/** Files npm puts in the tarball whatever `files` says (npm docs: package.json,
    README, LICENCE/LICENSE, CHANGELOG). Root only — `src/README.md` is not
    special. */
const ALWAYS_PACKED = /^(package\.json|readme|licen[cs]e|changelog)(\.[^.]+)?$/i;

/**
 * A `files` entry as a matcher. Entries are gitignore-flavoured globs, and a
 * bare directory name covers everything under it — `"dist"` packs
 * `dist/util/hast.js`. The glob translation is deliberately GENEROUS: a
 * pattern this gets slightly wrong should over-match and stay quiet rather
 * than fail a correct manifest, because a guard that cries wolf gets switched
 * off (the same reasoning that keeps props tables out of this file). None of
 * the four manifests uses a glob today; this exists so the first one to try
 * is not silently mishandled.
 */
function globToRegExp(entry) {
  const source = entry
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*\//g, "(?:.*/)?")
    .replace(/\*\*/g, ".*")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]");
  return new RegExp(`^${source}(?:/.*)?$`);
}

/**
 * The `files` entry that packs `path`, or null when nothing does.
 *
 * Later entries win over earlier ones and a leading `!` un-packs, which is
 * npm's own precedence.
 *
 * @param {unknown} files  The manifest's files array, or undefined.
 * @param {string} path    Package-relative, no leading "./".
 */
function packedBy(files, path) {
  /* No files[] at all means npm packs the whole directory: every target is
     covered by definition, and there is nothing here to report. */
  if (!Array.isArray(files)) return "(no files[]; npm packs the directory)";
  if (!path.includes("/") && ALWAYS_PACKED.test(path)) return "(npm always packs this)";

  let packed = null;
  for (const raw of files) {
    if (typeof raw !== "string") continue;
    const negated = raw.startsWith("!");
    const entry = (negated ? raw.slice(1) : raw).replace(/^\.\//, "").replace(/\/+$/, "");
    const covers = /[*?]/.test(entry)
      ? globToRegExp(entry).test(path)
      : path === entry || path.startsWith(`${entry}/`);
    if (covers) packed = negated ? null : raw;
  }
  return packed;
}

/**
 * Every (subpath, condition, target) triple in an `exports` map, flattened.
 *
 * Handles the three shapes the spec allows — a bare string, a condition
 * object, and an array of fallbacks — because a manifest is free to use any
 * of them and a walker that only knows the shape this repo uses today stops
 * checking the moment somebody adds a `"node"` condition.
 */
function exportTargets(exports, subpath = ".", conditions = []) {
  if (exports === null) return []; // a deliberately blocked subpath
  if (typeof exports === "string") return [{ subpath, conditions, target: exports }];
  if (Array.isArray(exports)) {
    return exports.flatMap((entry, i) =>
      exportTargets(entry, subpath, [...conditions, `[${String(i)}]`]),
    );
  }
  if (typeof exports !== "object") return [];

  const keys = Object.keys(exports);
  /* The top level is either all subpaths or all conditions; below it, always
     conditions. Sugar ("exports": "./x.js") is handled by the string case. */
  const isSubpathMap = conditions.length === 0 && keys.every((key) => key.startsWith("."));
  return keys.flatMap((key) =>
    isSubpathMap
      ? exportTargets(exports[key], key, conditions)
      : exportTargets(exports[key], subpath, [...conditions, key]),
  );
}

/**
 * JSON with the comments this house style asks for. tsconfig.build.json
 * carries the statement of the whole distribution strategy in a block
 * comment, so JSON.parse alone chokes on the file that has to be read to know
 * where a build emits. Trailing commas are not handled — this throws, and the
 * one caller turns that into a finding rather than a stack trace.
 */
function readJsonc(path) {
  const text = readFileSync(rel(path), "utf8");
  let out = "";
  let inString = false;
  let escaped = false;
  let inLine = false;
  let inBlock = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (inLine) {
      if (char === "\n") {
        inLine = false;
        out += char;
      }
      continue;
    }
    if (inBlock) {
      if (char === "*" && next === "/") {
        inBlock = false;
        i += 1;
      }
      continue;
    }
    if (inString) {
      out += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      out += char;
      continue;
    }
    if (char === "/" && next === "/") {
      inLine = true;
      i += 1;
      continue;
    }
    if (char === "/" && next === "*") {
      inBlock = true;
      i += 1;
      continue;
    }
    out += char;
  }
  return JSON.parse(out);
}

/** Every emitted .js and .d.ts under a package's dist/, as { abs, rel }. */
function emittedModules(packageDir) {
  const out = [];
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (entry.name.endsWith(".js") || entry.name.endsWith(".d.ts")) {
        out.push({
          abs,
          rel: `packages/${packageDir}/dist/${abs.slice(abs.lastIndexOf("dist/") + 5)}`,
        });
      }
    }
  };
  walk(rel("packages", packageDir, "dist"));
  return out;
}

/**
 * Every value a single `*` takes when `pattern` is matched against the tree,
 * or null when the pattern's own directory is missing. `*` spans slashes, the
 * way Node's resolver treats it, so this walks.
 */
function expandStar(packageDir, pattern) {
  const star = pattern.indexOf("*");
  const head = pattern.slice(0, star);
  const tail = pattern.slice(star + 1);
  const dir = head.slice(0, head.lastIndexOf("/") + 1);
  const base = rel("packages", packageDir, dir);
  if (!existsSync(base)) return null;

  const found = [];
  const visit = (absolute, prefix) => {
    for (const entry of readdirSync(absolute, { withFileTypes: true })) {
      /* npm never packs node_modules, and a pattern rooted at the package
         directory ("./*": "./*.js") would otherwise walk the whole install. */
      if (entry.name === "node_modules") continue;
      const path = `${prefix}${entry.name}`;
      if (entry.isDirectory()) visit(join(absolute, entry.name), `${path}/`);
      else if (
        path.startsWith(head) &&
        path.endsWith(tail) &&
        path.length >= head.length + tail.length
      ) {
        found.push(path.slice(head.length, path.length - tail.length));
      }
    }
  };
  visit(base, dir);
  return found;
}

for (const name of readdirSync(rel("packages"))) {
  const manifestPath = `packages/${name}/package.json`;
  if (!existsSync(rel(manifestPath))) continue;

  const manifest = readJson(manifestPath);
  /* Same rule as §3, for the same reason: a private package is never
     published, so it has no tarball for an exports map to be wrong about. */
  if (manifest.private === true) continue;
  if (manifest.exports === undefined) continue;

  /* Where this package's build puts things, read from the build config rather
     than assumed, so a package that renames outDir is followed rather than
     reported wholesale. */
  let layout = null;
  const buildConfig = `packages/${name}/tsconfig.build.json`;
  if (typeof manifest.scripts?.build === "string" && existsSync(rel(buildConfig))) {
    try {
      const options = readJsonc(buildConfig).compilerOptions ?? {};
      if (typeof options.outDir === "string" && typeof options.rootDir === "string") {
        layout = {
          outDir: options.outDir.replace(/^\.\//, "").replace(/\/+$/, ""),
          rootDir: options.rootDir.replace(/^\.\//, "").replace(/\/+$/, ""),
        };
      }
    } catch (error) {
      fail(
        buildConfig,
        `this file could not be parsed (${error instanceof Error ? error.message : String(error)}), so the exports check cannot tell what the build emits.`,
        "Make it valid JSON with comments (no trailing commas). Until it parses, every dist/ target in this package's exports map is checked as though it shipped unbuilt, which will report targets that the build would in fact produce.",
      );
    }
  }

  /*
    EMITTED SPECIFIERS, for every publishable package.

    The checks around this one ask whether a promised file is on disk; none of
    them opens one. A dist whose modules import each other with specifiers
    Node cannot resolve passes all of them and fails on a consumer's first
    import.

    That was not hypothetical: every package here emitted .d.ts files
    importing `./name.ts`, because sources use `.ts` specifiers so
    `node --experimental-strip-types` can run them directly, and
    `rewriteRelativeImportExtensions` rewrites the JS emit but not the
    declarations. 66 specifiers across four packages, every one of which would
    have failed a consumer's typecheck. scripts/fix-dts-specifiers.mjs runs in
    each build; this is what proves it ran.
  */
  for (const file of emittedModules(name)) {
    const text = readFileSync(file.abs, "utf8");
    for (const match of text.matchAll(/(?:from\s*["']|import\(\s*["'])(\.[^"']*)["']/g)) {
      const specifier = match[1];
      if (specifier.endsWith(".js")) {
        if (existsSync(join(dirname(file.abs), specifier))) continue;
        fail(
          file.rel,
          `imports "${specifier}", which is not a file in the tarball.`,
          "A relative specifier in published output is resolved literally. Point it at an emitted file.",
        );
        continue;
      }
      fail(
        file.rel,
        `imports "${specifier}", which a consumer cannot resolve.`,
        specifier.endsWith(".ts")
          ? "A .ts specifier in published output needs allowImportingTsExtensions, which itself requires noEmit — most consumers cannot enable it, so the types fail to resolve. scripts/fix-dts-specifiers.mjs rewrites these; check it ran in this package's build script."
          : "Node's ESM resolver adds no extension, so this is ERR_MODULE_NOT_FOUND on first import. Write the source specifier with an explicit .ts extension — rewriteRelativeImportExtensions emits .js from it.",
      );
    }
  }

  for (const { subpath, conditions, target } of exportTargets(manifest.exports)) {
    const at = `exports["${subpath}"]${conditions.length > 0 ? ` (${conditions.join(" → ")})` : ""}`;

    if (typeof target !== "string") continue;
    if (!target.startsWith("./")) {
      fail(
        manifestPath,
        `${at} is "${target}", which is not a relative path.`,
        'Every target in an exports map must start with "./" — Node rejects anything else, so this subpath resolves for nobody.',
      );
      continue;
    }

    const published = target.slice(2);
    /*
      THE EMITTED FILE, NOT A GUESS AT THE SOURCE BEHIND IT.

      This used to infer a source path from the target (strip outDir, swap
      .js/.d.ts for .ts, prepend rootDir) and check THAT existed, because
      check:distribution once ran in a CI that never built. Two real defects
      came out of the indirection, both found by an adversarial pass:

        - it ignored the build config's include/exclude, so an export into
          outDir passed whenever a same-named source existed anywhere under
          rootDir — even when the build was configured to skip it, and so
          would emit nothing (specimens excludes src/astro exactly this way);
        - the extension mapping did the opposite of its own comment. For a
          target that is neither .js nor .d.ts — a .css copied into dist by a
          future step — it fell through to the source path unchanged and
          PASSED on finding the source, when the comment claimed it would
          fail. tsc copies nothing, so that export would be missing from the
          tarball.

      ci.yml now runs `pnpm build` before this script (and before `pnpm
      check`, which needs the emitted types anyway), so the honest check is
      the direct one: look at the file the consumer will actually resolve.
    */
    const onDisk = published;

    if (published.includes("*")) {
      const stars = expandStar(name, onDisk);
      if (stars === null || stars.length === 0) {
        fail(
          manifestPath,
          `${at} is "${target}" and matches no file in the package (nothing under packages/${name}/${onDisk.slice(0, onDisk.indexOf("*"))}).`,
          `Point the pattern at a directory that has files in it, or drop the subpath. A wildcard export that expands to nothing is a subpath every consumer gets ERR_PACKAGE_PATH_NOT_EXPORTED from.`,
        );
        continue;
      }

      /* One finding per subpath, not one per match: sixteen behaviors falling
         out of files[] is one mistake in one line, and printing it sixteen
         times buries the other sections. */
      const missed = stars
        .map((star) => published.replace("*", star))
        .filter((path) => packedBy(manifest.files, path) === null);
      if (missed.length > 0) {
        fail(
          manifestPath,
          `${at} is "${target}", and ${String(missed.length)} of the ${String(stars.length)} files it expands to are outside files[] — for example ${missed[0]}.`,
          `Add a files[] entry covering them (files[] is currently ${JSON.stringify(manifest.files ?? null)}). Everything local resolves through the package directory, where files[] does not apply; files[] is what npm packs, so the consumer gets ERR_MODULE_NOT_FOUND. Confirm with \`npm pack --dry-run\` in packages/${name}.`,
        );
      }
      continue;
    }

    if (!existsSync(rel("packages", name, onDisk))) {
      fail(
        manifestPath,
        `${at} is "${target}", and packages/${name}/${published} does not exist.`,
        layout && published.startsWith(`${layout.outDir}/`)
          ? `That path is inside ${layout.outDir}/, so either the build has not run in this working tree (\`pnpm build\`) or nothing in ${layout.rootDir}/ emits it — check tsconfig.build.json's include/exclude as well as the file itself. Until it emits, the subpath is dead on arrival in the tarball.`
          : "Fix the path or drop the subpath. This package ships this file as it stands, so the target is published exactly as written here and a consumer resolves this string literally.",
      );
      continue;
    }

    if (packedBy(manifest.files, published) === null) {
      fail(
        manifestPath,
        `${at} is "${target}", which no files[] entry packs.`,
        `Add an entry covering ${published} (files[] is currently ${JSON.stringify(manifest.files ?? null)}). Everything local resolves through the package directory, where files[] does not apply; files[] is what npm packs, so the consumer gets ERR_MODULE_NOT_FOUND. Confirm with \`npm pack --dry-run\` in packages/${name}.`,
      );
    }
  }
}

/* ====================================================== 7. publish metadata
   THE INVARIANTS A FIRST PUBLISH CREATED, AND NOTHING KEPT.

   Four manifests declared "license": "MIT" for months with no LICENSE file
   anywhere in the repo, and npm does not hoist a root LICENSE into member
   tarballs — so every one of them would have published a licence claim with
   no licence. That was fixed by hand; this is what stops it coming back, and
   what stops the same class of drift in the fields npm needs to publish at
   all.

   `repository` is load bearing rather than decorative: npm requires it to
   generate provenance, and release.yml sets NPM_CONFIG_PROVENANCE=true, so a
   manifest missing it does not publish unsigned — it fails.

   Private packages are skipped, the same rule section 3 uses for package
   docs: nothing here describes a tarball that will never exist.
   ======================================================================== */

const PUBLISH_FIELDS = [
  "description",
  "license",
  "repository",
  "homepage",
  "bugs",
  "author",
  "keywords",
];

for (const name of readdirSync(rel("packages"))) {
  const manifestPath = `packages/${name}/package.json`;
  const manifest = readJson(manifestPath);
  if (manifest.private === true) continue;

  for (const field of PUBLISH_FIELDS) {
    if (manifest[field] !== undefined) continue;
    fail(
      manifestPath,
      `"${field}" is missing.`,
      field === "repository"
        ? 'npm requires it to generate provenance, and release.yml sets NPM_CONFIG_PROVENANCE=true — without it the publish fails rather than going unsigned. Include a "directory" for the workspace member.'
        : `Add it. Every other publishable package here has one, and npm shows it on the package page.`,
    );
  }

  if (!existsSync(rel("packages", name, "LICENSE"))) {
    fail(
      manifestPath,
      `license is ${JSON.stringify(manifest.license ?? null)} and packages/${name}/LICENSE does not exist.`,
      "npm does not hoist the root LICENSE into a member tarball, so this package would publish a licence claim with no licence. Copy the root LICENSE into the package.",
    );
  } else if (packedBy(manifest.files, "LICENSE") === null) {
    fail(
      manifestPath,
      `packages/${name}/LICENSE exists but no files[] entry packs it.`,
      `Add "LICENSE" to files[] (currently ${JSON.stringify(manifest.files ?? null)}). It is on disk and absent from the tarball, which is the same outcome as not having one.`,
    );
  }
}

/* ------------------------------------------------------------------ output */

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
