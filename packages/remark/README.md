# @blocks-md/remark

Directive authoring and accessibility lint rules for
[blocks](https://github.com/sethcottle/blocks) — the accessible component kit
for the content layer.

Plain markdown, no MDX, no component runtime:

```md
:::callout{type=warning}
The importer reads the first sheet of a workbook and ignores the rest.
:::
```

compiles to the exact HTML `<Callout type="warning">` serves — the inlined
drawing, the printed word, the body wrapper, and the `data-blocks-part` hooks
— so the kit's stylesheets, behaviours and build guards all recognise it.

And the kit's guard philosophy, in the pipeline: a bare markdown image, an
orphaned footnote, an uncaptioned table, or a callout stripped to a coloured
box **stops the build and prints the fix**.

## Install

```bash
npm install @blocks-md/remark
```

You do not need to add `remark-directive` yourself — both plugins add it, and
unified de-duplicates it if you add it too.

## Use

```js
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { remarkBlocks, remarkBlocksLint } from "@blocks-md/remark";

const file = await unified()
  .use(remarkParse)
  .use(remarkBlocksLint) // lint first: it reads directives before they compile
  .use(remarkBlocks)
  .use(remarkRehype)
  .use(rehypeStringify)
  .process(source);
```

Astro:

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import { remarkBlocks, remarkBlocksLint } from "@blocks-md/remark";

export default defineConfig({
  markdown: { remarkPlugins: [remarkBlocksLint, remarkBlocks] },
});
```

The components' stylesheets still have to reach the page — the plugin emits
markup, not CSS. Import `@blocks-md/core/styles/blocks.css` once per site and
the component sheet for each component you use; `:::tabs` also needs
`@blocks-md/core/behaviors/tabs` on the page (see **Runtime** below).

## Directives

| Syntax | Component | Attributes |
| --- | --- | --- |
| `:::callout{type=…}` | [callout](https://github.com/sethcottle/blocks/blob/main/docs/components/callout.md) | `type` (`note`\|`warning`\|`insight`, required), `label` |
| `:::disclosure{summary=…}` | [disclosure](https://github.com/sethcottle/blocks/blob/main/docs/components/disclosure.md) | `summary` (required), `open` |
| `::::tabs{label=…}` + `:::tab{label=…}` | [tabs](https://github.com/sethcottle/blocks/blob/main/docs/components/tabs.md) | set: `label` (required) · panel: `label` (required), `level` (2–6, default 3) |
| `::outcome{value=… label=… basis=…}` | [outcome](https://github.com/sethcottle/blocks/blob/main/docs/components/outcome.md) | `value`, `label`, `basis` — all required |
| `:::pull-quote{who=…}` | [pull-quote](https://github.com/sethcottle/blocks/blob/main/docs/components/pull-quote.md) | `who`, `role` (needs `who`), `source`, `sourceUrl` (needs `source`) |

Every directive also takes `class` (or the `.name` shortcut) and `id` (or
`#name`). Attribute names match the component props exactly, so one spelling
works in `.astro`, `.mdx` and `.md`. An `id` may be claimed once per
document — the second one is refused, naming the line of the first, because
a repeated id makes a fragment link reach only the first block and points a
second tab at a panel it does not own.

```md
::::tabs{label="Platform"}
:::tab{label="iOS"}
Steps for iOS.
:::

:::tab{label="Android"}
Steps for Android.
:::
::::
```

**Colon counts decrease inwards.** A fence of the same length closes the set
at the first panel, which silently produces a one-tab set, a loose section,
and a paragraph reading `:::` — both halves of that wreckage are refused
with the fix printed. The same rule applies to anything nested: a callout
inside a panel inside a set is `:::::tabs` → `::::tab` → `:::callout`.

Unknown directive names and unknown attributes are **errors**, never silent
passthrough: an unhandled directive renders as an anonymous `<div>` and
nothing says so. If another plugin in your pipeline owns a name, list it:

```js
.use(remarkBlocks, { ignore: ["youtube"] })
```

Text directives that are not the kit's are left alone — `:hover` in a
sentence about CSS is a text directive as far as remark-directive is
concerned, and a markdown kit cannot refuse the word.

## Lint rules

`remarkBlocksLint` runs all nine. **Its default is `severity: "error"`**,
which throws on the first fault — accessibility invariants are build errors
with corrective messages, not lint warnings.

| Rule id | Refuses |
| --- | --- |
| `footnote-ids` | a footnote id containing whitespace (not footnote syntax at all) |
| `footnote-duplicates` | a second definition of one id (the first wins; the second is dropped) |
| `footnote-orphans` | a reference with no definition, and a definition nobody references |
| `footnote-markup` | hand-written `data-footnote-*` markup beside the generated list |
| `no-bare-image` | `![alt](src)` (no intrinsic dimensions ⇒ layout shift) and an `<img>` missing width/height/alt/loading |
| `table-caption` | a markdown table (its syntax cannot carry a caption) and an uncaptioned `<table>` |
| `callout-channels` | a callout missing its drawing, its word, or its variant class |
| `tabs-structure` | an unnamed set, a set of one, a panel with no heading, nesting, an orphan panel |
| `directive-shape` | everything else the compiler would refuse — blank summaries, missing `basis`, unknown names, leftover fences, an `id` claimed twice, a kit name in the wrong shape (`::callout`, `:tab`) |

```js
.use(remarkBlocksLint, {
  severity: "warn",                     // report instead of throwing
  rules: { "no-bare-image": "off" },    // e.g. when rehypeFigure handles images
})
```

Each rule is also exported on its own as an ordinary remark-lint rule, for a
`.remarkrc` in a repository that has no build:

```js
import { remarkLintNoBareImage } from "@blocks-md/remark";

const config = { plugins: ["remark-directive", [remarkLintNoBareImage, "error"]] };
```

Every message names the file, the line, the column, and prints the fix:

```
src/content/posts/example.md:3:1 Markdown image syntax cannot carry width and
height, so the browser cannot reserve the image's box and the page reflows
when the file decodes. … Write the figure instead: <figure
class="blocks-figure" …>
```

## Runtime

`remarkBlocks` records what the document used on the vfile, so a page with no
tab set in it ships none of the tabs behaviour:

```js
file.data.blocks; // { components: ["callout", "tabs"], runtime: ["tabs"] }
```

Hand-written `<blocks-tabs>` markup counts too — it needs the behaviour
exactly as much as `::::tabs` does — read from the source with code fences
masked, so a page documenting the copy block does not opt itself in.

Load `@blocks-md/core/behaviors/tabs` only when `runtime` includes `"tabs"`.
Everything else in this package is zero-JavaScript by design. (Astro hands
pages only the frontmatter off the vfile — copy it across with a four-line
plugin; the recipe is in
[docs/packages/remark.md](https://github.com/sethcottle/blocks/blob/main/docs/packages/remark.md#runtime).)

## What has no directive

Media components (figure, gallery, carousel, video, embed, narration,
lightbox) are file-backed: their guards are about facts only a build can
learn — intrinsic pixel dimensions, a captions track, a poster — so they
belong to `@blocks-md/rehype`, which reads the files. Footnotes and prose
hardening upgrade what the pipeline already emits from ordinary markdown, so
they need no new syntax. Reaching for one of those names produces a message
saying where its authoring surface actually is. The reasoning is in
[docs/packages/remark.md](https://github.com/sethcottle/blocks/blob/main/docs/packages/remark.md).

## License

MIT
