---
name: remark
title: "@blocks-md/remark"
description: Remark plugins that give plain markdown the kit's authoring surface — :::callout, :::disclosure, ::::tabs, ::outcome, :::pull-quote compiled to each component's served markup — plus nine lint rules that turn the kit's build guards into pipeline errors with corrective messages.
category: package
a11y_summary: Directives compile to the byte-for-byte served markup the shipped behaviours and guards recognise; unknown names and attributes are refusals rather than silent passthrough; nine rules refuse bare images, footnote orphans/duplicates/whitespace ids, unnamed tab sets, colour-only callouts, and uncaptioned tables — each naming file, line, column, and printing the fix.
---

The kit's markdown surface. Two plugins:

- **`remarkBlocks`** — five directives that compile to the components' served
  HTML, so a plain `.md` file gets callouts, disclosures, tab sets, outcomes
  and pull quotes with no component layer and no copy-paste ritual.
- **`remarkBlocksLint`** — nine rules generalising the guard architecture
  from `registry/src/astro/*/guards.ts` into the unified pipeline.
  conventions §8, applied to markdown instead of to component props.

Why the package exists: every competing kit assumes you hand-author JSX or
Svelte templates. None of them meet an author in the remark/rehype pipeline,
which is where editorial sites actually live. Nothing here works unless the
emitted markup is exactly what the shipped components serve — so the test
suite compares its output against the copy blocks in
`docs/components/callout.md` and `docs/components/outcome.md`, not against
this package's intent.

## Install

```bash
pnpm add @blocks-md/remark
```

`remark-directive` is added by both plugins; unified de-duplicates it if you
also add it yourself.

## Usage

```js
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { remarkBlocks, remarkBlocksLint } from "@blocks-md/remark";

const file = await unified()
  .use(remarkParse)
  .use(remarkBlocksLint)
  .use(remarkBlocks)
  .use(remarkRehype)
  .use(rehypeStringify)
  .process(source);
```

**Order matters.** `remarkBlocksLint` goes BEFORE `remarkBlocks`: after the
compiler runs, the directives are elements and the directive-aware rules
have nothing left to read. (Nothing is lost if you get it the wrong way
round — the compiler refuses the same faults by throwing — but the lint
layer's severity options stop applying to them.)

Astro:

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import { remarkBlocks, remarkBlocksLint } from "@blocks-md/remark";

export default defineConfig({
  markdown: { remarkPlugins: [remarkBlocksLint, remarkBlocks] },
});
```

remark-cli, for a repository with no build:

```js
// .remarkrc.mjs
import { remarkBlocks, remarkBlocksLint } from "@blocks-md/remark";

export default {
  plugins: [[remarkBlocksLint, { severity: "warn" }], remarkBlocks],
};
```

This package emits markup, not CSS or JavaScript. The page still needs
`@blocks-md/core/styles/blocks.css` plus each component's stylesheet from
the registry, and `:::tabs` needs the tabs behaviour (see
[Runtime](#runtime)).

## The directives

### callout

```md
:::callout{type=warning}
The importer reads the first sheet of a workbook and ignores the rest.
:::

:::callout{type=warning label="Known limit"}
…
:::
```

| Attribute | Type | Default | Notes |
| --- | --- | --- | --- |
| `type` | `note` \| `warning` \| `insight` | — (required) | Drives the drawing and the printed word together. An invented variant is a refusal, not an empty box. |
| `label` | string | the variant's word | Overrides the printed word ("Known limit"). Also the localisation surface. Blank is a refusal. |

Emits the copy block from `docs/components/callout.md` verbatim, inlined
Phosphor drawing included, and keeps the load-bearing space between `</svg>`
and the word.

`variant=` is **not** an alias for `type` — it is a refusal that prints
`type=`. The roadmap's shorthand spelt it `variant`; the component prop is
`type`, and one name across `.astro`, `.mdx` and `.md` is worth more than
matching a sketch.

### disclosure

```md
:::disclosure{summary="The full nginx config"}
Everything folded away goes here — paragraphs, fences, lists.
:::

:::disclosure{summary="Methodology" open}
…
:::
```

| Attribute | Type | Default | Notes |
| --- | --- | --- | --- |
| `summary` | string | — (required) | The visible line and the control's accessible name. Blank is a refusal: the browser would supply a label in its own language. |
| `open` | boolean | off | Presence is the switch. `open=false` is a **refusal**, not "off" — HTML boolean attributes are presence-gated (`hidden="false"` hides), and a surface that reads `false` as off teaches a rule the platform does not have. DECISIONS entry 12, generalised. |

### tabs / tab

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

| Attribute | On | Type | Default | Notes |
| --- | --- | --- | --- | --- |
| `label` | `tabs` | string | — (required) | The QUESTION the tabs answer ("Platform"), not the answers. Becomes the tab list's accessible name. |
| `label` | `tab` | string | — (required) | The panel's name. It is the served heading's text and the tab's text — one string, no second place to drift. |
| `headingLevel` | `tab` | 2–6 | 3 | Heading level of the served heading. A skipped level is a hole in the outline, and the outline is the whole of the no-script experience. Writing `level` is refused by name and pointed here. |

The output is `<blocks-tabs>` around a run of headed `<section>`s: no
tablist, no `hidden` on anything. The picker is built at runtime from those
headings, so a tab cannot disagree with its panel and the no-JavaScript
state is the default rather than a fallback.

**The colon-count trap.** remark-directive closes a container at the first
fence of the same length, so `:::tabs` wrapping `:::tab` parses as a set
containing ONE panel, a second panel loose in the article, and a paragraph
whose text is `:::`. Measured, not supposed — and it looks fine in the
source. The outer set therefore needs **more colons than its panels**
(`::::tabs`), and both halves of that wreckage are refused with the fix
printed:

- a `:::tab` that is not inside a set, and
- a leftover fence paragraph.

Refused too: fewer than two panels, content loose between panels (it would
land inside `<blocks-tabs>` belonging to no tab, shown under every one of
them and named by none), and a set nested anywhere inside another set —
including inside a panel, which is the shape that actually gets written.

**Colon counts decrease inwards**, and the rule generalises past tabs: any
directive nested inside another needs FEWER colons than its container. A
callout inside a panel inside a set is five, four, three:

```md
:::::tabs{label="Platform"}
::::tab{label="iOS"}
:::callout{type=warning}
Watch out.
:::
::::

::::tab{label="Android"}
Fine.
::::
:::::
```

### outcome

```md
::outcome{value="41%" label="fewer failed verifications" basis="against the 2022 baseline, over six months of live traffic"}
```

| Attribute | Type | Notes |
| --- | --- | --- |
| `value` | string | The figure, written as it should read: `41%`, `3.2x`, `11 seconds`. |
| `label` | string | What the figure measures, no leading article, **no trailing punctuation**. |
| `basis` | string | What it is measured against, or over what span. Required — this is the field the component exists for. |

One `<p>` holding one sentence. The markup writes the comma between the
parts and the full stop at the end, so trailing punctuation on `label` or
`basis` is refused rather than trimmed: quietly editing somebody's copy is
how a surface ends up with a rule nobody knows about.

A one-line (leaf) directive, because there is no slot — every word of the
sentence is an attribute, and content in the bracket position would have
nowhere to go, so it is refused rather than dropped.

### pull-quote

```md
:::pull-quote{who="P4" role="Research participant" source="Round two interviews" sourceUrl="/research/round-two/"}
I stopped checking the dashboard because it never told me anything I
couldn't already see out the window.
:::

:::pull-quote
Nobody reads the manual until the thing is already on fire.
:::
```

| Attribute | Type | Notes |
| --- | --- | --- |
| `who` | string | Who said it. A `<span>`, never a `<cite>` — the HTML spec says a person's name is not the title of a work. |
| `role` | string | Requires `who`. A role with nobody attached is not an attribution. |
| `source` | string | The named work. This is the `<cite>`. |
| `sourceUrl` | string | Requires `source`. Lands on `blockquote[cite]` and links the work. Non-`http(s)`/`mailto`/relative schemes are refused — the markdown pipeline sanitises link destinations, and an attribute written by a plugin would go round that. |

With an attribution it is a `<figure>` + `<blockquote>` + `<figcaption>`;
without one, a bare `<blockquote>`. A `<figure>` whose `<figcaption>` would
be empty announces as a figure with nothing in it to describe, so the
wrapper appears only when there is something to put in it.

Why a directive when markdown already has `>`: a blockquote carries the
words and cannot carry who said them. (Writing `>` inside the directive is
refused — the directive writes the `<blockquote>`, and nesting one inside it
is announced as two levels of quoting.)

### Common attributes

Every directive takes `class` (or the `.name` shortcut) and `id` (or
`#name`). Kit classes come first, exactly as `class:list` emits them. A
panel's `id` is preserved because the tabs runtime keeps author ids so
shared fragment links keep working.

**An `id` may be claimed once per document.** The second directive to write
one is refused, naming the line the first is on. `id` is a surface only this
authoring path has — the `.astro` skins have no `id` prop — so nothing else
in the kit was checking it, and two elements with one id is not a duplicate
name but a broken one: a fragment link, a contents row and
`getElementById` all reach the first and never the second. On tab panels it
is worse than unreachable. The runtime keeps author ids and copies each
panel's into its tab's `aria-controls`, so a repeated id points the second
tab at the first panel — a tab wired to a panel it does not own. Ids are
compared exactly, because HTML ids are case-sensitive: `#Limits` and
`#limits` are two ids.

### Refusals, not passthrough

An unhandled directive does not disappear: mdast-util-to-hast renders it as
an anonymous `<div>`. So `:::calout{type=note}` would ship a box with no
drawing, no word, and no border — the colour-only callout the component
exists to refuse, arrived at by a typo. Unknown block and line directive
names are therefore errors, with a near-miss guess where there is one.

Pipelines running another directive plugin list its names:

```js
.use(remarkBlocks, { ignore: ["youtube"] })
```

**Text directives are left alone** unless they name one of the kit's
components. `:hover`, `:focus-visible` and `:where` are text directives as
far as remark-directive is concerned, and a kit whose own documentation is
markdown cannot refuse the word `:hover` in a sentence. Block and line
directives are unambiguous — nobody types `:::` by accident — so there the
refusal stands.

## Which components earn a directive

The line is not "which would be nice". It is which ones a directive can
render **correctly and completely**, given that a published plugin cannot
import from `registry/` (a copy-source distribution that is never published)
and so must re-implement every guard it needs.

| Component | Directive | Why |
| --- | --- | --- |
| callout, disclosure, tabs/tab, outcome, pull-quote | **yes** | Static, served-complete blocks. Their whole input is prose plus a handful of short strings that plain markdown has no syntax for, and every guard they carry is re-implementable in a plugin. |
| figure, gallery, carousel, video, embed, narration, lightbox, before-after, annotated-image | no — `@blocks-md/rehype` | File-backed media. Their guards are about facts only a build can learn: intrinsic pixel dimensions (a build error to omit — without them the page reflows when the image decodes), a captions track, an ffprobe result, a self-hosted poster. A directive that made an author retype `1600 900` into their prose would be a second authoring surface for the same component and a second place for the number to be wrong. `rehypeFigure` probes the file. |
| footnote-preview, prose (table/pre/link) | no — `@blocks-md/rehype` | They upgrade what the pipeline already emits from ordinary markdown syntax. A directive would be a worse way to write `[^1]`. This package guards them with lint rules instead. |
| breadcrumbs, page-nav, table-of-contents, link-list, meta-list, product-shelf | no — component or frontmatter | They take arrays of records. The only way to express a record array in directive attributes is one nested directive per row, which is a data format wearing prose syntax. That data belongs in frontmatter or the page template. |
| call-to-action, product-card, subscribe | no — component | Their guards are about POSITION and RELATIONSHIP: gated content that must be absent from the DOM rather than hidden in it (DECISIONS entry 17), and a card declaring a material connection having to name where its disclosure lives — `disclosedBy="shelf"` is then half-checked by the *shelf*, which reads its own rendered slot and refuses a member pointing at a sentence it does not print (DECISIONS entry 27). A leaf directive has no way to state a claim about the component around it. Their copy is also whole sentences, which as directive attributes would be quoted strings where markdown does not run. `<Subscribe variant="unlock">` already refuses the markdown path outright, for a reason a directive cannot fix: a markdown body has already been rendered by the time anything reads it. |
| playground | no — component | DECISIONS entry 13 refuses a hand-written markdown form: escaping `srcdoc` is a machine's job, and dropping the served preview would gut the no-JS state. |

Reaching for one of the "no" names produces a message saying where the
authoring surface actually is, rather than a bare "unknown directive".

## The lint rules

`remarkBlocksLint` runs all nine, in this order.

| Rule id | Refuses | Generalised from |
| --- | --- | --- |
| `footnote-ids` | an id containing whitespace — `[^my note]` is not footnote syntax at all, so both halves render literally | `footnote-guards.ts` |
| `footnote-duplicates` | a second definition of one id: the first wins, the second is dropped, and one of the two notes is silently not on the page | `footnote-guards.ts` |
| `footnote-orphans` | a reference with no definition (renders as literal `[^1]` in the sentence, reading as a typo) and a definition nobody references (dropped from the output entirely) | `footnote-guards.ts` |
| `footnote-markup` | hand-written `data-footnote-ref` / `data-footnotes` / `class="footnotes"` — it lands beside the generated list sharing ids with it, so the back link goes to the wrong reference | `footnote-guards.ts` |
| `no-bare-image` | `![alt](src)` — no width or height, so the box cannot be reserved and the page reflows on decode — and a hand-written `<img>` missing width, height, alt, a decorative claim, or a loading decision | `image-guards.ts` (ProseImage) |
| `table-caption` | a markdown table (GFM syntax cannot carry a `<caption>`, so every one of them is unnamed), an uncaptioned `<table>`, and an empty `<caption>` | `prose/guards.ts` |
| `callout-channels` | a callout missing its drawing or its word, and one whose class list names no variant | `callout/guards.ts` |
| `tabs-structure` | an unnamed set, a set of one, a panel with no heading, nesting, and an orphan panel — on both the directive and the hand-written surface | `tabs/guards.ts` |
| `directive-shape` | everything else the compiler would refuse: blank summaries, a missing `basis`, a role with nobody attached, unknown directive names, leftover fences, an `id` claimed twice, and any kit name written in the wrong shape (`::callout`, `:tab`) | this package |

Ordering is not cosmetic: whitespace footnote ids are reported before the
orphan rules, because a mistyped id makes both halves of a pair look like
orphans of each other and the useful message is the one naming the real
fault. The orphan and duplicate rules skip malformed ids for the same
reason.

**`callout` and `tabs` are handed to their own rules only in the shape those
rules read.** `callout-channels` inspects container directives named
`callout`; `tabs-structure` descends container directives. Neither can see a
kit name written any other way — `::callout{type=note}`, a `:callout` in a
sentence, `::tab`, `::tabs` — and the compiler refuses every one of those. So
`directive-shape` picks them up instead, in the compiler's own sentences. A
mis-shaped kit name sitting *directly inside* a `:::tabs` is still
`tabs-structure`'s (it refuses the lot as loose content), so nothing is
reported twice. The hand-over used to be unconditional, which meant the lint
layer's default build-guard mode passed a document `remarkBlocks` threw
on — and what that document shipped was the anonymous `<div>` this package
exists to refuse.

### Two modes

```js
.use(remarkBlocksLint)                        // build guard: throws on the first fault
.use(remarkBlocksLint, { severity: "warn" })  // reports everything, throws nothing
.use(remarkBlocksLint, { rules: { "no-bare-image": "off" } })
```

`"error"` is the default because accessibility invariants are build errors
with corrective messages, not lint warnings (AGENTS.md non-negotiable 6).
`"warn"` is for the two cases where stopping a build is the wrong tool: a
repository being brought up to the standard a file at a time, and a reporter
that wants every fault in one pass rather than the first.

Turn `no-bare-image` off in a pipeline that runs `rehypeFigure` — that
plugin upgrades markdown images itself, probing the file for the dimensions
this rule asks the author to type. The rule's own message says so.

### As ordinary remark-lint rules

Each rule is also exported wrapped in `unified-lint-rule`, so it takes
remark-lint severity (`false`, `[1]`, `["error"]`), carries `ruleId` and
`source: "blocks"` on every message, and works with reporters, `--frail`,
and `remark-message-control`'s `<!--lint disable-->` comments:

```js
import { remarkLintNoBareImage, remarkLintTabsStructure } from "@blocks-md/remark";

export default {
  plugins: [
    "remark-directive", // required for the directive-aware rules on this path
    [remarkLintNoBareImage, "error"],
    [remarkLintTabsStructure, "error"],
  ],
};
```

Exported names: `remarkLintFootnoteIds`, `remarkLintFootnoteDuplicates`,
`remarkLintFootnoteOrphans`, `remarkLintFootnoteMarkup`,
`remarkLintNoBareImage`, `remarkLintTableCaption`,
`remarkLintCalloutChannels`, `remarkLintTabsStructure`,
`remarkLintDirectiveShape`. Each has a matching `check…` function for
calling directly from a content loader.

### One wording per fault

The lint rules do not re-implement the compiler's checks; they RUN the
compiler and re-file what it refuses as a message at the same place
(`reportRefusals`). The compiler throws — it has to, because a directive it
does not understand cannot be passed through — and the lint layer says the
same sentences under a rule id. There is one explanation of each fault in
the codebase and no way for the two channels to drift. (The compile
functions never mutate the tree they read; a test asserts it.)

### Code is never scanned

Two rules read the raw source rather than the tree, because the faults they
look for are not nodes: an undefined footnote reference is never tokenised
as one (micromark only recognises `[^1]` when a matching definition exists),
and hand-written kit markup arrives as one `html` node covering thirty
lines. Both mask `code` and `inlineCode` first — by exact node ranges, not
by a fence-guessing regex — so a post that DOCUMENTS this syntax is never
refused for the examples it is explaining. Masked characters become spaces,
so every reported line and column stays honest.

One consequence worth knowing: `[^a-z]` written in prose, outside backticks,
is reported as an orphaned footnote reference. It is also literal text in
the rendered page, so the report is not wrong — and the message says to put
it in backticks or escape the bracket.

## Runtime

```js
file.data.blocks; // { components: ["callout", "tabs"], runtime: ["tabs"] }
```

`components` is what the document used; `runtime` is the subset that needs a
behaviour on the page. This is the question `assertTabsSource` answers on
the Astro side, read from the source rather than guessed, so a page with no
tab set ships none of the tabs behaviour.

**Hand-written markup counts.** A document that pastes the `<blocks-tabs>`
copy block out of `docs/components/tabs.md` instead of writing `::::tabs`
reports `{ components: ["tabs"], runtime: ["tabs"] }`, because it needs the
behaviour exactly as much as the directive form does. The test is
`assertTabsSource`'s own (`/<blocks-tabs\b/`) run over source with code
fences masked, so a page documenting the copy block does not opt itself in.
Counting only compiled directives answered `[]` here, and a consumer
following the instruction above then shipped a served-only tab set with no
error anywhere — the served document is complete by design (DECISIONS entry
4), so the page even looked intentional. That is DECISIONS entry 9's failure
mode, and the fix is the same: say out loud what needs a runtime. `tabs` is
the only hand-written form this package scans for; the rest of the kit's
markup surface belongs to `@blocks-md/rehype`, which reads the files.

Any unified consumer reads it straight off the returned vfile. **Astro is
the exception**: it hands pages the frontmatter and nothing else off the
vfile, so surface it with a four-line plugin after `remarkBlocks`:

```js
// astro.config.mjs
function exposeBlocks() {
  return (_tree, file) => {
    const frontmatter = file.data.astro?.frontmatter;
    if (frontmatter) frontmatter.blocks = file.data.blocks;
  };
}

export default defineConfig({
  markdown: { remarkPlugins: [remarkBlocksLint, remarkBlocks, exposeBlocks] },
});
```

```astro
---
const { Content, frontmatter } = await render(entry);
---
{frontmatter.blocks?.runtime.includes("tabs") && <TabsRuntime />}
```

Everything else this package emits is zero-JavaScript by design.

## Anti-patterns

- **Do not put `remarkBlocks` before `remarkBlocksLint`.** The compiler runs
  first, the directives become elements, and the directive-aware rules see
  an empty document. The faults still stop the build (the compiler throws),
  but `severity` and per-rule overrides stop applying to them.
- **Do not write `:::tabs` around `:::tab`.** Same-length fences close at
  the first panel. Use `::::tabs`.
- **Do not use `ignore` to silence a typo.** It is for directive names
  another plugin owns. Silencing `calout` there ships the anonymous `<div>`
  the refusal exists to prevent.
- **Do not add a second spelling for an attribute.** `variant`, `title`,
  `author`, `url` are refusals that print the kit's name for the thing, and
  that is the point: one name reaches `.astro`, `.mdx` and `.md`.
- **Do not turn `table-caption` off because "markdown tables are fine".**
  They are unnamed tables, and the rule is the only thing between a content
  directory and a screen reader announcing "table, 6 columns, 14 rows"
  fourteen times.
- **Do not assume your markdown links are sanitised.** They are not, and
  this package's `sourceUrl` guard is not a restatement of something the
  pipeline already does. Measured on a plain `remark-parse → remark-gfm →
  remark-rehype → rehype-stringify` chain: `[x](javascript:alert(1))`
  serialises as `<a href="javascript:alert(1)">` and
  `[x](data:text/html,<b>)` as `<a href="data:text/html,%3Cb%3E">` —
  `mdast-util-to-hast` runs `normalizeUri`, which percent-encodes and has no
  scheme allowlist. The guard here covers the attributes this plugin writes
  and nothing else. A pipeline rendering markdown you did not write owes
  itself `rehype-sanitize`.
- **Do not rely on this package for CSS or behaviour.** It emits markup. The
  stylesheets ship with `@blocks-md/core` and the registry components; a
  page that renders `:::tabs` and never loads the tabs behaviour is a run of
  headed sections, which is correct but is not a tab set.

## Tests

```bash
pnpm --filter @blocks-md/remark test    # node --test, no build step
pnpm --filter @blocks-md/remark check   # tsc --noEmit
```

The suite covers every directive's compiled output and every rule's pass and
fail cases. Two of its tests read the copy blocks out of
`docs/components/callout.md` and `docs/components/outcome.md` and compare
the compiled HTML against them, so a doc and a plugin cannot drift apart
quietly.
