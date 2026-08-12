---
name: prose
title: Prose hardening
description: Three components that harden what a markdown pipeline emits — tables and code blocks become named scroll regions whose keyboard tab stop exists only while there is something to scroll, and links stop opening new tabs without saying so.
category: content
a11y_summary: Overflow scrollers are reachable by keyboard (WCAG 2.1.1) and named by their own document text (role=group, never a landmark), with the tab stop measured and removed when the content fits — never while it holds focus; a data table without a caption refuses to build; new tabs are opt-in (WCAG G200) and always announced, in text for assistive technology and with a visible mark for everyone else.
---

## Install

```bash
npx shadcn@latest add @blocks/prose
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

One item installs three components. Manual: copy
`registry/src/astro/prose/` (`ProseTable.astro`, `ProsePre.astro`,
`ProseLink.astro`, `prose-table.css`, `prose-pre.css`, `prose-link.css`,
`guards.ts`, `links.ts`, `strings.ts`) into
`src/components/blocks/prose/` and install the package the behavior lives
in:

```bash
pnpm add @blocks-md/core
```

Load the kit's entry stylesheet once per site (it declares the cascade
layer order these stylesheets paint into):

```css
@import "@blocks-md/core/styles/blocks.css";
```

`ProseTable` and `ProsePre` carry their own `<script>`, so nothing else is
needed on the component path. Pages that **hand-write** the served markup
(component-free `.md` content) import the runtime once from the page
template:

```astro
<script>
  import "@blocks-md/core/behaviors/prose";
</script>
```

`ProseLink` has no behavior module at all — the served anchor is the whole
component.

## Usage

### Every link, table, and code block in a pipeline

The three components are shaped to be bound to the elements a markdown
pipeline emits, through Astro's `components` prop:

```astro
---
import { render } from "astro:content";
import ProseLink from "../components/blocks/prose/ProseLink.astro";
import ProsePre from "../components/blocks/prose/ProsePre.astro";

const { Content } = await render(entry);
---

<Content components={{ a: ProseLink, pre: ProsePre }} />
```

`table` is deliberately **not** in that list by default: `<ProseTable>`
requires a name, and markdown table syntax cannot carry one (see
[Accessibility](#accessibility)). Bind it once your tables are written as
HTML with captions, or write them as components.

### prose-table

```mdx
import ProseTable from "../components/blocks/prose/ProseTable.astro";

<ProseTable caption="Response times by region, March 2026">
  <thead>
    <tr><th scope="col">Region</th><th scope="col">p50</th><th scope="col">p99</th></tr>
  </thead>
  <tbody>
    <tr><td>eu-west</td><td>41 ms</td><td>180 ms</td></tr>
    <tr><td>us-east</td><td>38 ms</td><td>166 ms</td></tr>
  </tbody>
</ProseTable>
```

When the prose above the table already introduces it, name it for
assistive technology only — the same `<caption>` element, visually hidden:

```mdx
<ProseTable label="Response times by region, March 2026">…</ProseTable>
```

Hand-written HTML, for component-free markdown (ids are yours to keep
unique on the page):

```html
<blocks-prose-table class="blocks-prose-table" data-blocks-part="prose-table">
  <div
    class="blocks-prose-table__scroll"
    data-blocks-part="prose-table-scroll"
    data-blocks-scroller
    role="group"
    tabindex="0"
    aria-labelledby="t1-caption"
    aria-describedby="t1-hint"
  >
    <table class="blocks-prose-table__table">
      <caption id="t1-caption" class="blocks-prose-table__caption">
        Response times by region, March 2026
      </caption>
      …
    </table>
  </div>
  <span id="t1-hint" class="blocks-visually-hidden" data-blocks-scroll-hint
    >Scrolls sideways. While it is focused, the arrow keys scroll it.</span
  >
</blocks-prose-table>
```

Enforce the same rules on that path from your content loader:

```ts
import { assertProseTableMarkup, assertProsePreMarkup } from "../components/blocks/prose/guards";

assertProseTableMarkup(entry.body, `src/content/posts/${entry.id}.md`);
assertProsePreMarkup(entry.body, `src/content/posts/${entry.id}.md`);
```

### prose-pre

Bound to `pre`, it names every fence from its language:

```astro
<Content components={{ pre: ProsePre }} />
```

Written by hand, or when the subject is not the language:

```mdx
import ProsePre from "../components/blocks/prose/ProsePre.astro";

<ProsePre lang="rust"><code>{sample}</code></ProsePre>

<ProsePre lang="json" label="The failing response"><code>{payload}</code></ProsePre>

{/* Extra display names, merged over the kit's map. */}
<ProsePre lang="hcl" languages={{ hcl: "Terraform" }}><code>{config}</code></ProsePre>
```

Pass the code through a template literal (or the pipeline) rather than
indented markup: whitespace inside a `<pre>` is content, and template
indentation prints as a blank indented first line.

### prose-link

```mdx
import ProseLink from "../components/blocks/prose/ProseLink.astro";

{/* Nothing is forced: an external link still opens where the reader expects. */}
<ProseLink href="https://example.org/spec">the specification</ProseLink>

{/* Opt in to new tabs for external links — and to the warning that goes with them. */}
<ProseLink href="https://example.org/spec" newTab>the specification</ProseLink>
```

Site-wide, set your origin once. In Astro it comes from `astro.config`'s
`site` (`import.meta.env.SITE`) with no prop at all; elsewhere, edit
`proseLinkSite` in your copy of `links.ts`:

```ts
export const proseLinkSite: ProseLinkSite = {
  url: "https://example.com",
  /* Hosts that are also "here" — an alias, a docs subdomain. */
  hosts: ["www.example.com", "docs.example.com"],
};
```

The two are **merged**, so an Astro project that already sets `site` in
`astro.config` declares its aliases here and passes nothing per link:
`hosts` from `proseLinkSite`, `url` from the config. Precedence is prop →
`proseLinkSite` → `import.meta.env.SITE`. Per link, the prop takes the same
object:

```astro
<ProseLink href="https://docs.example.com/api" site={{ hosts: ["docs.example.com"] }}>the API</ProseLink>
```

Host comparison is exact: `www.example.com` is a different host from
`example.com`, and a scheme-relative `//cdn.other.test/a` is parsed like any
other absolute URL rather than mistaken for a path.

Translations (every component takes the same shape):

```astro
<ProseLink href="…" newTab strings={{ newTab: " (s'ouvre dans un nouvel onglet)" }}>…</ProseLink>
<ProseTable caption="…" strings={{ scrollHint: "Défile horizontalement…" }}>…</ProseTable>
```

## Props

### `<ProseTable>`

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `caption` | `string` | — | The table's name, shown above it as a real `<caption>`. Required unless `label` is passed. Blank fails the build. |
| `label` | `string` | — | The same `<caption>`, visually hidden: a name for assistive technology only. Blank fails the build; passing both `caption` and `label` fails the build. |
| `strings` | `Partial<ProseTableStrings>` | English | `{ scrollHint }` — the operating hint the scroll region is described by. |
| *(any `<table>` attribute)* | — | — | Passed straight through to the `<table>`, including `class` and `style` — they were written for that element. |

### `<ProsePre>`

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `lang` | `string` | `data-language` on the element | The language id the name is derived from. Unknown ids are used verbatim. |
| `label` | `string` | derived | An explicit accessible name, for the block whose subject is not its language. Blank fails the build. |
| `languages` | `Record<string, string>` | `defaultLanguageNames` | Extra or replacement display names, merged over the kit's map. |
| `strings` | `Partial<ProsePreStrings>` | English | `{ codeName, code, scrollHint }` — `codeName` is a template with a `{language}` placeholder, so word order is the translator's. |
| *(any `<pre>` attribute)* | — | — | Passed through, **except** `role`, `tabindex`, `aria-label`, `aria-labelledby`, and `aria-describedby`, which this component owns and re-emits once (see [Anti-patterns](#anti-patterns)). An incoming `aria-label` becomes the served name; an incoming `aria-labelledby` is honoured as the reference it is; an incoming `aria-describedby` is kept and the hint appended to it, and it survives the runtime's demotion (only the hint's id is subtracted). |

### `<ProseLink>`

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `newTab` | `boolean` | `false` | Open **external** links in a new tab, with the warning that has to go with one. Off by default (WCAG G200). |
| `mark` | `boolean` | on when a new tab opens | The visible glyph beside a new-tab link. `mark` on a same-tab link fails the build. |
| `site` | `string \| ProseLinkSite` | `proseLinkSite`, then `import.meta.env.SITE` | What counts as "here" — an absolute URL, or `{ url, hosts }` when an alias or a subdomain is also this site. Merged field by field with `proseLinkSite`; `url` must be an absolute URL, and anything else fails the build. |
| `strings` | `Partial<ProseLinkStrings>` | English | `{ newTab }` — the hidden warning inside the anchor. Keep its leading space. |
| *(any `<a>` attribute)* | — | — | Passed through. `target="_blank"` written by the author is annotated regardless of `newTab`; an author `rel` is kept and topped up with `noopener`. |

## Anatomy

```text
blocks-prose-table.blocks-prose-table               data-blocks-part="prose-table"
├── div.blocks-prose-table__scroll                  data-blocks-part="prose-table-scroll"
│   │   [data-blocks-scroller] [role=group] [tabindex] [aria-labelledby] [aria-describedby]
│   └── table.blocks-prose-table__table             data-blocks-part="prose-table-table"
│       ├── caption.blocks-prose-table__caption     data-blocks-part="prose-table-caption"
│       └── (the author's rows)
└── span.blocks-visually-hidden                     data-blocks-part="prose-table-hint"
        [data-blocks-scroll-hint] [hidden]

blocks-prose-pre.blocks-prose-pre                   data-blocks-part="prose-pre"
├── span.blocks-visually-hidden                     data-blocks-part="prose-pre-name"
├── span.blocks-visually-hidden                     data-blocks-part="prose-pre-hint"
│       [data-blocks-scroll-hint] [hidden]
└── pre.blocks-prose-pre__code                      data-blocks-part="prose-pre-code"
        [data-blocks-scroller] [role=group] [tabindex] [aria-labelledby] [aria-describedby]

a.blocks-prose-link                                 data-blocks-part="prose-link"
├── (the link text)
├── span.blocks-visually-hidden                     data-blocks-part="prose-link-new-tab"
└── svg.blocks-prose-link__mark                     data-blocks-part="prose-link-mark"
```

Four contracts hold this together:

- **`data-blocks-scroller`** marks the element the runtime measures. Move it
  and nothing is measured (the served state stands, which is why that
  failure is quiet rather than broken).
- **`data-blocks-scroll-hint`** marks the operating-hint span, which is put
  behind `[hidden]` in the same step that removes the tab stop and revealed
  again with it. Served unhidden; restored unhidden on teardown. Markup
  without the mark simply keeps its hint text in every state.
- **The name lives once.** The scroll region is `aria-labelledby` the
  table's own `<caption>` / the code block's hidden name span — never a
  copy of the text.
- **Runtime state lands on the root**: `data-blocks-ready`,
  `data-scrollable`, `data-overflow-start`, `data-overflow-end`.

## Theming

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-prose-table-margin-block` | `var(--blocks-space-8)` | Block margin around a table; collapses with consumer flow margins. |
| `--blocks-prose-table-radius` | `var(--blocks-radius-3)` | The scroll box's corner radius. |
| `--blocks-prose-table-min` | `auto` | Minimum inline size of the `<table>`. Set `max-content` to stop a many-column table squeezing its text and let it scroll instead. |
| `--blocks-prose-pre-margin-block` | `var(--blocks-space-8)` | Block margin around a code block. |
| `--blocks-prose-pre-padding` | `var(--blocks-space-4)` | Padding inside the code block. |
| `--blocks-prose-pre-radius` | `var(--blocks-radius-3)` | Corner radius. |
| `--blocks-prose-pre-fs` | `var(--blocks-fs-body)` | Code type size. |
| `--blocks-prose-pre-tab-size` | `2` | `tab-size` for tab-indented code. |
| `--blocks-prose-link-mark-size` | `0.85em` | The new-tab glyph's box, in `em` so it tracks the text. |

Style by part:

```css
[data-blocks-part="prose-table-caption"] {
  font-variant-caps: all-small-caps;
}
```

The overflow state is public API. A "there is more this way" cue is
deliberately **not** shipped — an edge fade over a table's last column
hides data, and that is not a trade a kit gets to make inside somebody
else's article — but everything needed to add one is on the root, and only
while the behavior is attached:

```css
/* Only ever true once the runtime has measured: ready-gated by construction. */
[data-blocks-part="prose-table"][data-overflow-end] .blocks-prose-table__scroll {
  mask-image: linear-gradient(to right, #000 calc(100% - 3rem), transparent);
}
```

Global tokens consumed: `--blocks-ink-2` (table caption — measured on
`--blocks-bg-ground`: light 14.55:1 · dark 14.30:1, AAA),
`--blocks-ink` on `--blocks-bg-raised` (code — light 19.80:1 · dark
17.18:1, AAA), `--blocks-rule` (the code block's edge — light 1.26:1 ·
dark 1.26:1 on `--blocks-bg-ground`, non-informational),
`--blocks-hairline`, plus spacing, radius, and type tokens.

**The two scroll boxes edge themselves differently, on purpose.** The code
block paints a `--blocks-rule` hairline; the table's scroll box paints **no
rest-state edge at all**, and its hairline stays reserved width with
`transparent` written literally, so `--blocks-rule` is not consulted there
and setting it changes nothing. The reason is what each box was using to
be a box. The code block had a fill, and on shadcn's default palette
`--card` and `--background` are the same pure white — measured, the fill
separation is 1.00:1 in light — so its boundary had gone and the reserved
hairline was coloured to give it one back at zero layout cost. The table's
box never painted a fill: the cell rules belong to your prose and the
caption above it is its name, so nothing was lost and nothing is restored.
Give the table's box a visible edge through its part if you want one
(`[data-blocks-part="prose-table-scroll"] { border-color: … }`).

The new-tab mark declares no colour at all: it is drawn in `currentColor`,
so it is by construction exactly as legible as the link text, in any theme.
Ratios are restated at the consumption sites in the stylesheets.

**Syntax highlighting wins.** A highlighter writes its theme onto the
`<pre>` as an inline style, which beats every layered rule in
`prose-pre.css` by the cascade's own contract. That is intended: the
foreground and background of a highlighter theme were designed together,
and half-overriding them would produce a pair nobody has measured. The
kit's plane paints only when no highlighter ran.

## Accessibility

**The tab stop is the point, and so is its absence.** `overflow-x: auto`
is what stops a wide table or a long code line from widening the document
(WCAG 1.4.10 reflow). It also creates a scroll container that, in engines
which do not focus scrollers on their own, no keyboard user can reach —
WCAG 2.1.1. So the served HTML carries `tabindex="0"` unconditionally,
which is correct for every reader whose script never arrives, and the
behavior measures the box and **removes** the stop when there is nothing
to scroll. A build cannot decide this: whether content overflows depends
on viewport, font size, and zoom, all of which change while someone reads.
Enhancement that can only subtract cannot leave a reader worse off than
the document did.

**The stop is never taken out from under focus.** If the content stops
overflowing while the reader is standing on the scroller, the demotion is
deferred to the moment focus leaves — otherwise focus would fall to
`<body>` mid-read.

**The stop is named, and named with the document's own words.** The scroll
region is `role="group"` labelled by the table's `<caption>` or the code
block's hidden name span, and described by an operating hint ("the arrow
keys scroll it") — because a group role says what a thing is and nothing
about how to drive it. All four attributes (`role`, `aria-labelledby`,
`aria-describedby`, `tabindex`) are applied and removed in one step, so a
group can never explain a stop that does not exist, and a stop can never
announce nothing.

**And the hint TEXT moves with them.** Unhooking `aria-describedby` is not
enough on its own: the hint is visually hidden document text, which is fully
present in the accessibility tree by design, so a reader browsing linearly
would still meet "Scrolls sideways. While it is focused, the arrow keys
scroll it." in front of a table that does neither — a false statement, in the
one channel an attribute toggle does not reach. So the span marked
`data-blocks-scroll-hint` is hidden in the same step and revealed in the same
step. The code block's **name** span is deliberately not toggled: "Rust code"
is true of that block whether or not it scrolls.

**A description the pipeline wrote survives demotion.** `<ProsePre>` appends
its hint to an incoming `aria-describedby` rather than replacing it, and the
runtime subtracts only the hint's own id when it demotes — so a transformer's
line-numbers note stays attached to a code block that happens to fit. The kit
removes what the kit contributed.

**The measurement re-runs when the content changes, not just the box.** A
client-side highlighter (Prism, highlight.js, shiki-web) rewrites a code
block long after load: `scrollWidth` grows while every observed box stays the
same size, and a `ResizeObserver` reports nothing at all for the `<code>`
inside a `<pre>`, which is a non-replaced inline box. The runtime therefore
also watches the scroller's subtree with a `MutationObserver`, so a block
that gains overflow after enhancement gets its tab stop back without a
pointer ever touching it. (Font swaps are covered separately, by a
re-measure on `document.fonts.ready`.)

**`group`, not `region`.** `region` is a landmark: it would join the rotor
and the landmark cycle once per table and once per code fence, and a page
with eight code samples would bury its four real landmarks under a list of
them. `group` is in ARIA's structure category — it takes a name the same
way and is announced on entry, without touching the landmark outline.

**A data table has a name or it does not build.** `caption` or `label` is
required, exactly like `alt` or `decorative` on an image: a screen-reader
user who lands in an unnamed table hears its shape — "table, 6 columns, 14
rows" — and learns everything except what it is a table of. `label`
renders the same real `<caption>`, visually hidden, so naming a table
costs a prop and never costs a design. This closes the one guard hole the
source audit found in a directory where alt text, dimensions, and tab-set
labels were all already build errors.

**Markdown table syntax cannot carry a caption**, which is why
`assertProseTableMarkup` refuses it outright rather than letting a whole
content directory ship unnamed tables. It is the one guard in the kit that
refuses a piece of standard markdown, and the corrective message prints
the HTML form to write instead. (Wave 4's `@blocks-md/remark` directives
are where the ergonomic answer lands.)

**The code block's name is document text outside the `<pre>`.** Inside, it
would be content: copied with the code, and pasted into somebody's
terminal. Outside and visually hidden, it survives machine translation and
composes into the accessible name (conventions §5) without ever entering
the copy buffer.

**New tabs are opt-in and always announced.** WCAG G200 advises opening a
new window only when there is a reason to, and the reason is editorial, so
`newTab` defaults to off. When a new tab does open — because the prop
asked for it, or because the author wrote `target="_blank"` themselves —
the anchor carries "(opens in a new tab)" as real text inside it, so it
joins the accessible name and is announced as one phrase, and a visible
glyph tells sighted readers the same fact (G201). Neither audience is told
something the other is not.

**`mailto:` and `tel:` are never promised a tab.** They are external by
every measure and open no tab at all — they hand off to another
application. External and "is a web page" are two different questions, and
both are asked.

**External is decided by parsing, never by prefix matching.**
`https://example.com.evil.test/login` starts with your site's URL and is
not your site; a malformed href is treated as internal, because opening it
in a new tab and announcing that it goes somewhere else is a worse answer
than doing nothing.

**Keyboard**

| Key | Result |
| --- | --- |
| `Tab` | Moves onto a table or code block **only while it overflows**. Its name and the operating hint are announced on arrival. |
| `←` `→` | Scrolls the focused region. Native scrolling — nothing here intercepts it. |
| `Home` `End` | The document's own behaviour, deliberately: unlike the carousel filmstrip, these regions sit in the reading flow, and swallowing the page keys inside an article is worse than the long scroll they would save. |
| `Enter` / `Space` on a link | The browser's. `ProseLink` adds no key handling at all. |

**Right-to-left**: nothing here intercepts an arrow key, so the scrolling is
the platform's in both directions. What this component does measure is whether
there is anything left to scroll, and that is taken in start-distance space
(`Math.abs(scrollLeft)`) because a right-to-left scroller runs from 0 at its
inline start down to `−room` at its inline end — so the promote/demote of the
tab stop, the name and the operating hint behave identically either way.
Measured in Chrome on a `dir="rtl"` fixture, a code fence with 308 px of room:
`scrollLeft` 0 reported *start* absent / *end* present, −154 reported both,
−308 reported *start* present / *end* absent, and assigning a positive
`scrollLeft` clamped back to 0 — the negative-range convention every current
engine uses. The wrappers' own boxes, hairlines and paddings are logical
already, so they mirror without a rule of their own.

**Print**: scroll boxes stop scrolling (a scroll container on paper does
not clip, it omits), code wraps instead of running off the sheet,
`--blocks-prose-table-min` is released so a table reflows to the page, a
caption never prints away from its table, and the new-tab marks disappear
— paper has no tabs.

**Forced colors**: verified rather than patched. Text, focus rings, and
every semantic (the group, the name, the stop) survive untouched; what
does not is the box — author backgrounds flatten, and author border
colours are replaced along with them. Both scrollers therefore restate
their hairline as `CanvasText`, which is the same 1px either way: the
table's is reserved geometry gaining an edge without gaining a pixel, and
the code block's is its rest-state `--blocks-rule` edge being handed to
the user's own palette. This is the mode where a code block needs its box
most, because the syntax colouring that usually marks it out is gone too.
The link mark follows `currentColor` to `LinkText`.

**Reduced motion**: nothing in these components animates, so nothing is
owed (conventions §3).

**Support matrix** (do not claim support until a human has verified the
named pairing — see AGENTS.md):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

## Anti-patterns

- **Do not move the tab stop into the enhancement.** Adding `tabindex` on
  upgrade instead of removing it serves unreachable content to every
  reader whose bundle did not arrive, which is content loss rather than
  noise. The served state is the safe superset on purpose.
- **Do not give the scroll region `role="region"`,** or any landmark role.
  It buys an entry in the rotor per table and per code fence, and pays for
  it by burying the page's real landmarks.
- **Do not name the region with `aria-label`** (or copy the caption's text
  into one). Two copies of a name are two things that can disagree, and an
  attribute string is invisible to machine translation. Point at the
  caption.
- **Do not drop `data-blocks-scroll-hint` from a hand-written hint span,**
  or hide the span some other way. Without the mark the runtime cannot hide
  the hint when it removes the stop, so every table and code block that fits
  keeps telling a screen-reader user that the arrow keys scroll it — and it
  cannot tell the hint's id apart from a description the pipeline wrote, so
  demotion takes both.
- **Do not put the code block's name or hint inside the `<pre>`.**
  Everything in there is content: it would be copied, printed, and
  selected along with the code.
- **Do not spread incoming props over the attributes `ProsePre` owns.**
  Emitting `role`/`aria-label`/`tabindex` twice is invalid markup whose
  behaviour is decided by whichever the serializer wrote first — the
  defect a byte-comparison of two pipelines caught in the source, and the
  reason those five attributes are destructured out.
- **Do not ship a table without a caption because "the paragraph above
  says what it is".** The paragraph is not in the table's accessible name,
  and a reader arriving by table navigation never met it. Use `label` if
  the title should not be visible.
- **Do not force `target="_blank"` on every external link** (and do not
  "fix" the default). A new tab takes the back button away from a reader
  who did not ask for one; when there is a real reason, `newTab` is one
  prop and the warning travels with it.
- **Do not suppress the new-tab mark and keep the hidden text** without a
  reason. `mark={false}` is for sites whose link styling already carries
  the signal; used casually it re-creates the asymmetry where screen
  reader users know something sighted readers do not.
- **Do not style prose links from this component.** Colour, underline, and
  hover belong to the consuming document; `prose-link.css` deliberately
  declares nothing about the anchor, so the underline WCAG 1.4.1 depends
  on cannot be deleted from here.
- **Do not bind `ProseTable` to `table` and then work around the caption
  guard** by passing a blank string or a placeholder. An unnamed table
  that builds is the exact state this bundle exists to end.
