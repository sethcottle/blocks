---
name: rehype
title: "@blocks-md/rehype"
description: Five rehype plugins that upgrade markdown-pipeline HTML into blocks served markup — footnote previews, figures with measured dimensions, lightbox opt-in, tab sets, and the prose hardening — with the kit's accessibility invariants enforced as build errors.
category: package
a11y_summary: Every rule the Astro skins refuse at build time is refused here at pipeline level, through file.fail, so the message names the file, the line, the fix, and a greppable rule id; and every plugin emits markup that is complete and correct with JavaScript off.
---

# @blocks-md/rehype

The HTML-level upgrade plugins. They take what a markdown pipeline emits —
remark-gfm footnotes, `![alt](src)` images, runs of code fences, tables, links
— and turn it into the served markup the kit's components ship, so a plain
markdown site gets the same accessibility contract a hand-authored Astro page
does.

**Why this package exists.** Every competing component kit assumes you hand-
author JSX or Svelte templates. None of them meet an author in the
remark/rehype pipeline, which is where editorial sites actually live. The kit's
components are *designed* to be produced this way: served HTML is complete
without JavaScript by contract (conventions §1), so a plugin that emits it is
safe on any static site, with or without the runtime.

**What it is not.** No plugin here renders interaction. There is no trigger, no
tablist, no dialog, and no attribute doing nothing in any of this output. Those
are built by `@blocks-md/core` at the moment behaviour exists to answer them —
which is the whole reason a build-time pass is safe.

## Install

```bash
pnpm add -D @blocks-md/rehype
pnpm add @blocks-md/core        # the behaviors + styles the markup expects
```

Load the kit's stylesheet once per site, and the component stylesheets for the
components your content produces:

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

```js
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeStringify from "rehype-stringify";

import {
  rehypeFigure,
  rehypeFootnotePreview,
  rehypeLightbox,
  rehypeProse,
  rehypeTabs,
} from "@blocks-md/rehype";

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeFootnotePreview)
  .use(rehypeTabs)
  .use(rehypeFigure, { resolveFrom: ["public"] })
  .use(rehypeLightbox)
  .use(rehypeProse, { site: "https://example.com" })
  .use(rehypeStringify);
```

### The order, and why

No order is broken — every plugin ignores nodes another has already upgraded
**and recognises what another has added**, and the test suite proves both: the
whole pipeline is idempotent over its own output, and `rehypeProse` before
`rehypeFigure` produces the same document as the documented order, refusals
included. (That second half is maintained deliberately. `rehypeProse`
annotates a link by putting children inside the anchor, and `rehypeFigure`
counts an anchor's children to decide whether an image is standalone, so it
skips the two parts annotation adds — `prose-link-new-tab` and `prose-link-mark`.
A pass that adds children inside another's subject owes the same courtesy.)

This order produces the most:

1. **`rehypeFootnotePreview`** — touches only footnote references and the notes
   section; nothing else in the pipeline looks at those.
2. **`rehypeTabs`** — groups runs of code fences before anything wraps them.
   (It also recognises `<blocks-prose-pre>` wrappers, so the other order works;
   only one of the two is worth documenting.)
3. **`rehypeFigure`** — paragraphs of images become figures.
4. **`rehypeLightbox`** — stamps the figures `rehypeFigure` just built.
5. **`rehypeProse`** — last, because it hardens whatever the others produced,
   including the code blocks now sitting inside tab panels.

### The runtime half

These plugins emit markup; three of the five need a behavior on the page to
become interactive. Import it once per page (or per layout):

```js
import "@blocks-md/core/behaviors/footnote-preview"; /* then call it */
import "@blocks-md/core/behaviors/tabs";             /* bare import */
import "@blocks-md/core/behaviors/lightbox";         /* bare import */
import "@blocks-md/core/behaviors/prose";            /* bare import */
```

With none of them the document is still correct: named footnote links, a run of
headed sections, an ordinary figure, a reachable named scroll region.

### Refusals

Every rule is enforced with `file.fail`, so a unified reporter prints:

```text
src/content/posts/hello.md
  12:3  error  This image (src: /img/hero.png) has no alt text. A screen reader
               announces an image with no alt as its filename, which is worse
               than silence. …  blocks:figure:alt-required  @blocks-md/rehype
```

`ruleId`s are stable and greppable: `blocks:<plugin>:<rule>`. Every refusal in
this package is listed under its plugin below.

---

## `rehypeFootnotePreview`

Upgrades the GFM footnote output `remark-gfm` (and Astro's native `.md`
pipeline, which implements the same extension) already emits.

### What it changes

**The naming pass moves into the document.** GFM emits a reference whose
accessible name is the bare number — "1, link" tells a screen-reader user
nothing. The shipped behavior fixes that at runtime by inserting a visually
hidden span; doing it here means the name is in the served HTML, correct with
JavaScript off, correct for a reader-mode extension, and in the document's own
language rather than the bundle's.

This is legal at build time for the reason DECISIONS #7 already records:
"Footnote 1" names what the link **already is**, not a behaviour, so it cannot
outlive one. (The invariant about names — conventions §1.2 — is about controls
whose name promises an interaction.)

**It claims the ready mark**, and that is the coupling, not an optimisation.
`@blocks-md/core/behaviors/footnote-preview` skips any reference or notes
section carrying `data-blocks-ready`. Without the mark the runtime would
prepend a *second* hidden span and the reference would announce "Footnote
Footnote 1".

Consequence worth knowing: **the strings surface moves with the pass.** A page
whose references were named here is never re-named by the runtime, so
translations are configured on this plugin — which is the right place, since
the pipeline knows the document's language and a bundled script cannot receive
server props.

### Options

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `strings.referencePrefix` | `string` | `"Footnote "` | Hidden text inserted **before** the visible number. Include the trailing space — it is what separates the words in the accessible name. |
| `strings.referenceSuffix` | `string` | `""` | Hidden text inserted **after** the number, for languages that postfix the noun. |

Either half may be blank — English postfixes nothing — but **both blank throws
at construction**. In that configuration the pass adds no name and still
removes the pipeline's `aria-describedby` and claims `data-blocks-ready`, which
is the coupling that tells the runtime the reference is already named: the
reference would announce as the bare number with no context and no runtime left
to fix it, which is strictly worse than not running the plugin at all.
| `visuallyHiddenClass` | `string` | `"blocks-visually-hidden"` | Class for the injected name spans. |
| `onOrphanReference` | `"error" \| "warn" \| "ignore"` | `"error"` | What to do about a reference whose note is not in this document. Downgrade it when you render **excerpts** whose notes live on the full page. |
| `unhideHeading` | `boolean \| string` | `false` | Strip the class the pipeline puts on the generated "Footnotes" heading (`sr-only`). See below. |

### The markup it emits

Given the GFM output documented in
[footnote-preview](../components/footnote-preview.md#anatomy):

```html
<a href="#user-content-fn-1" id="user-content-fnref-1" data-footnote-ref
   data-blocks-part="footnote-preview-ref"
   data-blocks-footnote-marker="1"
   data-blocks-ready="true"
  ><span class="blocks-visually-hidden"
         data-blocks-part="footnote-preview-ref-label">Footnote </span>1</a>
```

and, on the notes section, `data-blocks-part` stamps on the section, the
heading, the list, each note, and each backref, plus `data-blocks-ready`.
The pipeline's `aria-describedby` is removed with the rename: keeping it would
announce "Footnote 1, Footnotes".

### `unhideHeading`

The pipeline puts `class="sr-only"` on the generated "Footnotes" heading. The
component's stylesheet un-hides it — a reader scrolling past the last paragraph
needs to know why the numbering restarted — but **unlayered CSS beats layered
CSS**, so a project that defines `.sr-only` unlayered (Tailwind's does) wins
that fight and the heading disappears for sighted readers while still
announcing to screen readers. That asymmetry is the exact thing the visible
heading exists to prevent. `unhideHeading: true` removes the class from the
document, which no cascade can undo. It is off by default because removing a
class a consumer's CSS may select is not something a plugin should do unasked.

### Refusals

| Rule id | Refuses |
| --- | --- |
| `blocks:footnote-preview:orphan-reference` | A reference pointing at an id that is not in the document — a link that jumps nowhere. Configurable via `onOrphanReference`. |
| `blocks:footnote-preview:duplicate-id` | Two elements claiming one footnote id (hand-written footnote HTML colliding with the generated list). Every jump lands on whichever the browser found first. Reported at the **second** element carrying the id — the collision, and the one to move. |
| `blocks:footnote-preview:empty-reference` | A reference with no text: nothing to name, nothing to click. |

---

## `rehypeFigure`

Markdown images become the [figure](../components/figure.md) component's served
markup.

### The two rules

**1. Alt is required, or decorative is declared.** `![](photo.png)` produces
`<img alt="">`, which is indistinguishable in a diff from a forgotten alt and
means the opposite thing. An empty alt has to say it meant it:
`role="presentation"` alongside `alt=""`, exactly as the figure component's
hand-written-markup guard demands.

**2. The box is reserved before the bytes arrive.** Markdown image syntax
cannot carry width and height, which is why the figure component's markdown
guard refuses `![alt](src)` outright — a build cannot know intrinsic size
without looking at the file. **A pipeline can look at the file.** That is why
this plugin exists and why the kit can accept plain markdown images at all:
local srcs are probed from disk, the numbers land on the `<img>`, and the
browser derives the aspect ratio and reserves the box before a byte arrives.

**Remote images are never fetched.** A build that reaches out over the network
for an intrinsic size depends on somebody else's uptime, breaks in offline or
sandboxed CI, and pings a third party on every rebuild. A remote src owes
explicit `width` and `height` (which an attribute syntax can supply), and the
refusal says so.

Probed formats: **PNG, JPEG, GIF, WebP, AVIF/HEIC, and SVG**.

- **SVG**: `width`/`height` in user units, else the `viewBox`. What the file
  opens with is not assumed — a UTF-8 BOM, an XML declaration, a comment, and
  the `<!DOCTYPE svg …>` that Inkscape, Illustrator and older Windows tooling
  emit are all recognised. "Unprobeable" is a refusal, and a refusal that is
  not true of the file is worse than no guard.
- **AVIF/HEIC**: the box tree is **walked** to `meta` → `iprp` → `ipco`, never
  searched for the bytes `ispe`. The head read includes compressed payload,
  four arbitrary bytes spell `ispe` in it eventually, and the largest-wins
  rule below would then hand a chance match the answer. A file can carry
  several genuine `ispe` boxes — one per item, and a thumbnail is an item — so
  among those the **largest** wins; a thumbnail is smaller than the image it is
  a thumbnail of by definition. A side above 65535px is treated as noise
  rather than a measurement.

Results are cached per path + mtime + size, so a watch-mode rebuild after
replacing an image measures the new file.

**Only an image alone in its paragraph becomes a figure.** `<figure>` is not
phrasing content: upgrading an image inside a sentence would have the HTML
parser rewrite the tree underneath the document. An inline image keeps its
markup — and still owes alt text, which is a rule about the image, not about
the wrapper.

### Options

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `resolveFrom` | `string[] \| (src, file) => string \| undefined` | `["public"]` | Where a local src is looked up. A root-relative src (`/img/x.png`) is joined onto each root; a relative one resolves against the markdown file's own directory first (co-located assets), then the roots. Pass a function for anything else. |
| `cwd` | `string` | `process.cwd()` | Base for relative roots. |
| `caption` | `"title" \| "off"` | `"title"` | `"title"` uses the markdown image title — `![alt](src "The caption")` — as the caption **and removes the title attribute**: a caption that is also a tooltip is a promise a pointer-less reader cannot collect. |
| `keepTitle` | `boolean` | `false` | Keep the `title` attribute after using it as a caption. |
| `probe` | `boolean` | `true` | Measure local files. Off in an environment with no file system — every image then owes explicit dimensions. |
| `inlineImages` | `"check" \| "ignore"` | `"check"` | `"check"` enforces the alt rule on images inside sentences without changing their markup. `"ignore"` skips them entirely, alt rule included. |
| `className` | `string \| string[]` | `[]` | Extra classes for every generated `<figure>`. |

### The authoring attributes

An authoring layer — [`@blocks-md/remark`](./remark.md)'s directives,
`rehype-attr`, MDX, a CMS field — can put these on the image to reach the
component's props. They are **consumed, not served**: none of them appear in
the output.

| Attribute | Effect |
| --- | --- |
| `data-blocks-caption` | The caption, outranking the title. |
| `data-blocks-size` | `column` (default), `wide`, `bleed` — the width tier. `wide`/`bleed` need the [container contract](../components/figure.md). |
| `data-blocks-frame` | `raised` (default), `plain`, `hairline`. |
| `data-blocks-priority` | Above the fold: `loading="eager"` + `fetchpriority="high"` instead of lazy. Correct for at most one image per page. |

### The markup it emits

```html
<figure class="blocks-figure" data-blocks-part="figure">
  <img class="blocks-figure__media" data-blocks-part="figure-media"
       src="/img/hero.png" alt="The onboarding screen"
       width="1600" height="900" loading="lazy" decoding="async">
  <figcaption class="blocks-figure__caption"
              data-blocks-part="figure-caption">Step three.</figcaption>
</figure>
```

Attributes are emitted in the order the Astro skin emits them, so the two paths
can be compared as strings rather than as opinions. A linked image
(`[![alt](src)](/full)`) keeps the author's anchor, inside the figure.

### Refusals

| Rule id | Refuses |
| --- | --- |
| `blocks:figure:alt-required` | No alt, or `alt=""` with no `role="presentation"`. |
| `blocks:figure:decorative-with-alt` | `role="presentation"` and alt text — a presentational image is removed from the accessibility tree, so its alt would never be read. |
| `blocks:figure:decorative-with-caption` | A captioned image that claims to be decorative: a caption describes the image to the reader, which is the opposite claim. |
| `blocks:figure:dimensions-required` | Dimensions neither given nor measurable. The message says which: a remote URL (never fetched), a file not found (with every path it looked at), probing turned off, or a header it cannot read. |
| `blocks:figure:srcset-without-sizes` | Width-descriptor `srcset` with no `sizes`: the browser assumes 100vw and downloads the largest candidate for a reading-column figure, silently, on every visit. |
| `blocks:figure:size` / `blocks:figure:frame` | A tier or frame that is not one of the allowed values — it would render the default while reading as if it had done something. |

---

## `rehypeLightbox`

Opt-in, per-figure enlargement. The whole feature is one attribute and one
empty element: `<Figure zoom>` stamps `data-zoom` and knows nothing else; the
[lightbox](../components/lightbox.md) runtime finds the mark and builds the
trigger, the dialog, and the zoom ladder.

**It serves no UI**, and that is the correct reading of the
progressive-enhancement invariant rather than an exemption from it
(DECISIONS #14): the figure IS the served content, complete on its own, and
serving a trigger to be wired up later is the exact shape conventions §1.2
forbids — a control whose name predates its behaviour.

### Options

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `figures` | `"marked" \| "all" \| (figure, image, file) => boolean` | `"marked"` | Which figures may be opened. `"marked"` reads the marker attribute off the image or the figure; `"all"` is a site-wide policy; a predicate is anything else. |
| `marker` | `string` | `"data-zoom"` | The attribute an authoring layer marks an image with. Lifted onto the figure, where the runtime looks; a custom marker never reaches the served HTML. |
| `runtimeElement` | `boolean` | `true` | Append the one `<blocks-lightbox>` element the runtime hangs off, when this document stamped at least one figure. A markdown page has no component to render it. |
| `runtime` | `{ wheel, fit, step, maxScale, strings }` | — | Attributes for that element, validated with the component's own bounds. Defaults are omitted rather than restated. |

### The refusal, and why it is asymmetric

**No alt, no zoom.** The trigger's accessible name is the enlarge action plus
the image's own description, so a decorative image would produce a button
announcing an action with no object.

- `"marked"` and a predicate are a **per-image claim** — somebody looked at
  this picture and said it is worth inspecting. Saying that about an image
  marked decorative is a contradiction the author wrote, and it fails the build
  (`blocks:lightbox:no-alt-no-zoom`).
- `"all"` is a **policy**, and a policy knows nothing about any particular
  image. A decorative figure is skipped in silence: refusing a whole build over
  an image the policy was never asked about would make the policy unusable, and
  skipping loses nothing.

The runtime enforces the same rule again where there is no build.

Runtime option bounds are refused too — `blocks:lightbox:wheel`,
`blocks:lightbox:fit`, `blocks:lightbox:step` (1.01–8),
`blocks:lightbox:max-scale` (>1, ≤32) — and they are the runtime's own bounds,
so a value that passes here is never silently re-defaulted in the browser.

---

## `rehypeTabs`

Runs of code fences, and directive-marked headed sections, become
[tabs](../components/tabs.md) served markup.

**What it emits is a run of headed sections, not a tablist**, and that is the
whole point (DECISIONS #8): three `<section class="blocks-tabs__panel">`
elements, each opening with a real heading, all visible, in source order, with
no `hidden` attribute on anything. The picker is built at runtime from those
headings. A build-time tablist is the one thing this architecture exists to
make impossible — a tab wired to a panel it does not own, and content deleted
for every reader whose bundle did not arrive.

### Grouping is conservative, on purpose

An adjacent run of fences becomes a tab set only when **every fence has a
language and the languages are all different**. Two `ts` fences in a row are
far more likely a wrong-way/right-way pair than a picker with two identically
named tabs, and a tab set whose tabs cannot be told apart is a defect this
plugin would have introduced.

Where the rule declines, nothing is written and a message says why — a
**warning, not an error**, because leaving the markup alone leaves a complete,
readable document (the behavior's own bail-out reasoning, one layer up). A run
that declines is passed through **whole**: a three-fence run whose first two
collide does not quietly become a two-tab set out of its tail.

### The directive path

A marked container is split at its first heading level:

```md
:::tabs{label="Platform"}
### iOS
Steps for iOS.

### Android
Steps for Android.
:::
```

Recognised either by tag name — remark-directive's generic mapping turns
`:::tabs` into a `<tabs>` element — or by the `data-blocks-tabs` attribute, so
whatever your directive layer emits, one of the two fits. The label is read
from `label` or `data-label`.

### Options

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `strings.codeGroupLabel` | `string` | `"Language"` | The name of a set built from code fences — the QUESTION the tabs answer. Becomes the tablist's accessible name at runtime. Blank throws at construction: the runtime refuses to build a picker for an unnamed set, so a blank label ships the fences with no picker at all. |
| `codeFences` | `boolean` | `true` | Group adjacent code fences. |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | `3` | The level of the generated panel headings. The served outline is the whole of the no-script experience — match the section the set sits in. |
| `languages` | `Record<string, string>` | kit map | Extra or replacement display names (`{ hcl: "Terraform" }`). |
| `container` | `{ tagName, property, labelProperties }` | `{ tagName: "tabs", property: "data-blocks-tabs", labelProperties: ["label", "data-label"] }` | How a marked container is recognised and named. |
| `onAmbiguousGroup` | `"warn" \| "ignore" \| "error"` | `"warn"` | What happens when a run cannot become a set. |

A container is **converted, not replaced**: the marker and every property the
label could have been read from are consumed, and everything else the author
wrote on it is served. An `id` may already be a fragment target somebody has
shared — core's tabs behavior takes exactly that position for panel ids, in as
many words — `class` is what the Astro skin's own `class` prop writes, and
`dir` belongs to a set whose panels are in another script. With `class` alone,
the output is byte-identical to `<Tabs class="…" label="…">`.

The language id is read from `data-language` on the `<pre>` (Shiki, Astro) or a
`language-*` / `lang-*` class on the `<code>` (mdast-util-to-hast's own output).
Fences already wrapped by `rehypeProse` are grouped through their wrapper.

### The markup it emits

```html
<blocks-tabs data-blocks-part="tabs" label="Language">
  <section class="blocks-tabs__panel" data-blocks-part="tabs-panel">
    <h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">TypeScript</h3>
    <pre><code class="language-ts">const a = 1</code></pre>
  </section>
  <section class="blocks-tabs__panel" data-blocks-part="tabs-panel">
    <h3 class="blocks-tabs__heading" data-blocks-part="tabs-heading">Rust</h3>
    <pre><code class="language-rs">let a = 1;</code></pre>
  </section>
</blocks-tabs>
```

### Refusals

| Rule id | Refuses |
| --- | --- |
| `blocks:tabs:unlabelled` | A container with no label. It becomes the tablist's accessible name; without it the group announces as unnamed and the runtime builds no picker at all. |
| `blocks:tabs:one-panel` | A set with fewer than two panels. One tab is not a choice: a single button that cannot be moved off, and with the script blocked, a heading with a border around it. |
| `blocks:tabs:unnamed-panel` | A panel whose heading is empty — the heading IS the tab's name. |
| `blocks:tabs:content-before-first-panel` | Content inside a container before its first heading: it belongs to no panel, so it would be shown whichever tab is selected. |
| `blocks:tabs:nested` | A tab set inside a tab set: two roving tab orders on one screen, with nothing telling a reader which row the arrow keys move in. |
| `blocks:tabs:ambiguous-group` | (Warning by default.) A run that cannot be named — a fence with no language, or two tabs that would share a name. |

---

## `rehypeProse`

The wave-3 [prose hardening](../components/prose.md) applied to whatever the
pipeline emits, for stacks that never reach an Astro component. Three passes,
each independently switchable.

**The served state is the safe superset; enhancement subtracts**
(DECISIONS #16). The tab stop, `role="group"`, `aria-labelledby` and
`aria-describedby` all ship in this HTML, and
`@blocks-md/core/behaviors/prose` removes them when the content fits — never
while the scroller holds focus. The inverse would leave a reader whose script
never arrived with an unreachable overflow scroller, which is the WCAG 2.1.1
failure the component exists to fix. A plugin that emitted the "clean" markup
and let the runtime add the stop would be shipping that failure to everyone the
runtime never reaches.

**The name lives once.** The region is `aria-labelledby` the table's own
`<caption>` or the code block's hidden name span — never a copy of the text in
an `aria-label`. One piece of document text, two references, no drift, and
machine translation reaches it because it IS the document.

### Options

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `tables` / `code` / `links` | `boolean` | `true` | The three passes. |
| `strings.scrollHint` | `string` | `"Scrolls sideways. While it is focused, the arrow keys scroll it."` | The operating hint a scroll region is described by. `role="group"` says what a reader has arrived at and nothing about how to drive it. |
| `strings.codeName` | `string` | `"{language} code"` | A template, not a suffix, so word order is the translator's. |
| `strings.code` | `string` | `"Code"` | The name for a fence with no language. |
| `strings.newTab` | `string` | `" (opens in a new tab)"` | The hidden warning inside the anchor. **Keep the leading space** — the accessible name is a concatenation of text nodes, and without it a reader hears "littlelink.io(opens in a new tab)" as one word. |
| `languages` | `Record<string, string>` | kit map | Extra or replacement language display names. |
| `visuallyHiddenClass` | `string` | `"blocks-visually-hidden"` | The kit's utility class. |
| `idPrefix` | `string` | `"blocks-prose"` | Generated ids. The sequence is per file and deterministic, so built HTML stays byte-stable between builds. |
| `newTab` | `boolean` | `false` | Open **external** links in a new tab. Off by default (WCAG G200: open a new window only when there is a reason to, and the reason is editorial). |
| `mark` | `boolean` | on for new-tab links | The visible glyph. On a same-tab link it is a build error. |
| `site` | `string \| { url, hosts }` | — | What counts as "here". Host comparison is exact; external is decided by **parsing** (`https://example.com.evil.test/` is not `https://example.com`), and a scheme-relative `//cdn.other.test/a` is parsed like any other absolute URL rather than mistaken for a path. Must be an absolute URL: see below. |
| `onUnnamedTable` | `"error" \| "skip"` | `"error"` | What to do about a table with no name. |

### The option guards

Two option mistakes throw a `TypeError` at construction — at `.use()`, once,
rather than identically on every file — because neither is a fact about any
document and neither has a line to point at. They are the Astro skin's
`assertSiteUrl` and `assertProseText`, ported: a rule enforced on one of two
authoring paths is not a rule.

- **A `site` that does not parse.** `"example.com"`, a number read out of a
  JSON config, `{ url: "example.com" }` — all refused. This is the option that
  fails silently in the direction that looks fine: with no host, every absolute
  href is external, so with `newTab` on, every internal link opens a new tab
  and announces it, and nobody notices until a reader asks why the site keeps
  spawning windows. `site: ""` and `{ hosts: [...] }` alone are legal (nothing
  is configured); `hosts` must be an array of strings.
- **A blank `strings.scrollHint`, `codeName`, `code`, or `newTab`.** A required
  option refuses an omission; nothing refuses an empty string arriving from a
  content collection, and every one of these ends up as an accessible name or a
  description, where empty is indistinguishable from broken.

### Tables

A table is named by its own `<caption>`, or by `data-blocks-caption` (visible)
or `data-blocks-label` (visually hidden, for a table the prose already
introduces) — both consumed, never served. An author's caption keeps its own
`id`, because somebody may already have linked to it.

```html
<blocks-prose-table class="blocks-prose-table" data-blocks-part="prose-table">
  <div class="blocks-prose-table__scroll" data-blocks-part="prose-table-scroll"
       data-blocks-scroller="" role="group" tabindex="0"
       aria-labelledby="blocks-prose-1-caption"
       aria-describedby="blocks-prose-1-hint">
    <table class="blocks-prose-table__table" data-blocks-part="prose-table-table">
      <caption id="blocks-prose-1-caption" class="blocks-prose-table__caption"
               data-blocks-part="prose-table-caption">Response times by region</caption>
      …
    </table>
  </div>
  <span id="blocks-prose-1-hint" class="blocks-visually-hidden"
        data-blocks-part="prose-table-hint" data-blocks-scroll-hint=""
    >Scrolls sideways. While it is focused, the arrow keys scroll it.</span>
</blocks-prose-table>
```

**Markdown table syntax cannot carry a caption**, which is why an unnamed table
is refused rather than guessed at: a screen-reader user who lands in one hears
its shape — "table, 6 columns, 14 rows" — and learns everything except what it
is a table of. Name it with an attribute syntax, write the table as HTML with a
caption, or take `onUnnamedTable: "skip"` knowingly.

### Code blocks

```html
<blocks-prose-pre class="blocks-prose-pre" data-blocks-part="prose-pre">
  <span id="blocks-prose-1-name" class="blocks-visually-hidden"
        data-blocks-part="prose-pre-name">Rust code</span>
  <span id="blocks-prose-1-hint" class="blocks-visually-hidden"
        data-blocks-part="prose-pre-hint" data-blocks-scroll-hint=""
    >Scrolls sideways. While it is focused, the arrow keys scroll it.</span>
  <pre class="blocks-prose-pre__code" data-blocks-part="prose-pre-code"
       data-blocks-scroller="" role="group" tabindex="0"
       aria-labelledby="blocks-prose-1-name"
       aria-describedby="blocks-prose-1-hint"><code class="language-rust">…</code></pre>
</blocks-prose-pre>
```

The name and the hint sit **outside** the `<pre>`: inside, they would be
content — copied with the code and pasted into somebody's terminal.

Naming precedence, carried over from the component: `data-blocks-label` on the
`<pre>`, then an incoming `aria-label` (a pipeline that bothered to name a block
knew something this plugin does not — it becomes document text), then the
language-derived name. An incoming `aria-labelledby` outranks all three,
because it points at text already in the document. An incoming
`aria-describedby` is **kept and the hint appended**, and the runtime subtracts
only the hint's own id, so a transformer's line-numbers note survives demotion.

An unknown language names itself verbatim (`mermaid code`) rather than being
dropped: title-casing an arbitrary token is a locale trap for no gain. Add it to
`languages` to give it a display name.

### Links

Nothing is forced. With `newTab` off — the default — an external link is
untouched apart from the class and the part stamp. With it on, or when the
author (or a CMS, or another plugin) already wrote `target="_blank"`, the
anchor gets **both channels**:

```html
<a href="https://example.org/spec" class="blocks-prose-link"
   data-blocks-part="prose-link" target="_blank" rel="noreferrer">the spec<span
   class="blocks-visually-hidden" data-blocks-part="prose-link-new-tab"> (opens in a new tab)</span><svg
   class="blocks-prose-link__mark" data-blocks-part="prose-link-mark" viewBox="0 0 24 24"
   width="24" height="24" aria-hidden="true" focusable="false" stroke-width="2"
   stroke-linecap="round" stroke-linejoin="round">…</svg></a>
```

The hidden note is **inside** the anchor so it joins the accessible name and is
announced as one phrase. The glyph is drawn in `currentColor`, so it is by
construction exactly as legible as the link text, in any theme.

`rel`: with no author value a new-tab link gets `noreferrer` (the kit's privacy
default, which implies `noopener`); with an author value the author is
authoritative about referrers and only the security floor — `noopener` — is
topped up.

`mailto:` and `tel:` are external by every measure and open no tab at all, so
they are never promised one. Footnote references and backrefs are never touched:
they belong to `rehypeFootnotePreview`.

### Refusals

| Rule id | Refuses |
| --- | --- |
| `blocks:prose:table-unnamed` | A data table with no name. |
| `blocks:prose:table-two-names` | A table named more than once (caption + attribute, or both attributes): two names that can disagree. |
| `blocks:prose:pre-unnamed` | A `<pre>` carrying `data-blocks-label` with nothing in it. The wrapper makes the block a focusable scroll region named by reference to that text, so a blank one is a tab stop that announces nothing — worse than the unnamed block it replaced. Drop the attribute and the fence's language names it. |
| `blocks:prose:mark-without-new-tab` | `mark: true` on links that do not open new tabs — the glyph would promise a behaviour the link does not have. |

---

## Guarantees

- **Unified-idiomatic.** Every export is a factory taking options and returning
  a transformer, usable through `.use()` in any unified pipeline.
- **Fully typed**, strict TypeScript, ESM only, named exports (no defaults).
- **Idempotent.** Running any plugin twice — or the whole documented pipeline
  over its own output — changes nothing. Each has a test for it, and so does
  the composition.
- **No plugin touches nodes another has upgraded.** The markers are the served
  markup itself (`data-blocks-ready`, `.blocks-figure`, `data-zoom`,
  `<blocks-tabs>`, `<blocks-prose-*>`), so hand-written kit markup and
  component-rendered markup are recognised the same way.
- **Both spellings of every attribute are read, and only one is written.** A
  hast property key is not an attribute name: `data-footnote-ref` is
  `dataFootnoteRef` in a tree `mdast-util-to-hast` built, and `class` is
  `className`. Trees arrive from `hast-util-from-html`, from `rehype-raw`, from
  an `hProperties` bag and from hand-built plugins, and those do not agree — so
  every read falls back to the literal name and every write collapses onto the
  canonical one. An attribute never serialises twice, and a check never misses
  markup because of how it was spelled.
- **Nothing is hidden.** No plugin emits `hidden`, `role="tablist"`,
  `role="tab"`, or any control. The served document is complete (conventions
  §1).

## Anti-patterns

- **Do not run `rehypeProse` before `rehypeTabs` and expect the fence-grouping
  message to make sense.** It works — wrapped fences are grouped through their
  wrapper — but the diagnostics read better in the documented order.
- **Do not add a pass that puts children inside a node another plugin measures
  without teaching that plugin to skip them.** This is the one way the
  order-independence claim above can be broken, and it breaks silently: the
  measuring plugin declines, no message is written, and a rule that exists to
  refuse layout shift simply does not run.
- **Do not turn `inlineImages: "ignore"` on to silence an alt error.** It
  silences the rule as well as the rewrite; the image is the thing to fix.
- **Do not point `resolveFrom` at a directory outside your project to "find"
  images.** If a src does not resolve inside the project, the answer is an
  explicit width and height, not a wider search path.
- **Do not use `figures: "all"` on a site with decorative figures and assume
  every figure got a trigger.** Decorative ones are skipped by design; mark the
  ones you mean.
- **Do not add `strings` overrides that drop the leading space in `newTab`.**
  The accessible name is a concatenation, and several engines insert no
  separator of their own.
- **Do not rely on this package to name your tables.** It refuses an unnamed
  table because a build is the last place the mistake is cheap; an attribute
  syntax (or `@blocks-md/remark`'s directives) is where the ergonomic answer
  lives.

## Known limitations

- **Remote images are never measured** — by design, stated above. Pass explicit
  dimensions.
- **AVIF/HEIC probing takes the largest `ispe` box** found by walking to
  `meta` → `iprp` → `ipco`. Correct for thumbnails; a file whose largest
  declared item is not the primary image owes explicit dimensions, and so does
  one that stores its properties somewhere other than the spec's location or
  declares a side above 65535px.
- **`rehypeFigure` upgrades only images alone in a paragraph.** An inline image
  is checked, never rewritten.
- **Fence grouping cannot read a fence's meta string.** Most pipelines drop it
  before hast, so the language is the only signal available; a set with
  hand-written names is what the directive container is for.
