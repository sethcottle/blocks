---
name: meta-list
title: Meta list
description: The facts strip above an article — role, company, years, platforms — as a real definition list, so every value reaches assistive technology as the description of its own term. Empty values drop out; a term may be drawn as a glyph without ever losing its word. Zero JavaScript.
category: content
a11y_summary: A real <dl>/<dt>/<dd>, so "Role" is the term for "Product Design Lead" rather than a string sitting above it; icon terms keep their word as document text (visually hidden by default, restored in print) and the glyph itself is aria-hidden, so every term has exactly one name and it is a word.
---

## Install

```bash
npx shadcn@latest add @blocks/meta-list
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/meta-list/` into your project (conventionally
`src/components/blocks/meta-list/`) — `MetaList.astro`, `meta-list.css`, and
`guards.ts` travel together. The component paints inside
`@layer blocks.components` and consumes `--blocks-*` tokens, so
`@blocks-md/core`'s entry stylesheet must be imported once per site (usually
in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

There is no behavior import: the meta list is static content and ships zero
JavaScript.

## Usage

Astro (or MDX with the component available):

```astro
---
import MetaList from '@/components/blocks/meta-list/MetaList.astro';
---

<MetaList
  items={[
    { label: 'Role', value: 'Product Design Lead' },
    { label: 'Company', value: 'Northwind' },
    { label: 'Years', value: '2019–2024', tabular: true },
    { label: 'Platforms', value: 'macOS, Windows' },
  ]}
/>
```

Values that are empty (or whitespace) drop the whole pair, so a record with
no platforms simply renders one fewer column — no blank cell under a heading
for a fact the page does not have:

```astro
<MetaList
  items={[
    { label: 'Role', value: 'Product Design Lead' },
    { label: 'Platforms', value: project.platforms ?? '' },
  ]}
/>
```

**A term drawn as a glyph.** Name a slot from the item, and put the glyph in
that slot. The label is still rendered — as visually hidden text beside the
mark — so the term/value pairing is untouched for a screen reader, and print
brings the word back beside the glyph:

```astro
<MetaList
  items={[
    { label: 'Narration', value: '11 min', icon: 'narration', tabular: true },
    { label: 'Words', value: '2,400', tabular: true },
  ]}
>
  <svg slot="narration" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M12 3a7 7 0 0 0-7 7v4a3 3 0 0 0 3 3h1v-6H7v-1a5 5 0 0 1 10 0v1h-2v6h1a3 3 0 0 0 3-3v-4a7 7 0 0 0-7-7Z" />
  </svg>
</MetaList>
```

Keep the word visible beside the glyph with `iconLabel: 'visible'`.

Plain-markdown pipelines (no component layer) hand-write the identical
markup. This is the canonical copy block — copy it whole; the guard below
refuses a trimmed one:

```html
<dl class="blocks-meta-list" data-blocks-part="meta-list">
  <div class="blocks-meta-list__pair" data-blocks-part="meta-list-pair">
    <dt class="blocks-meta-list__term" data-blocks-part="meta-list-term"><span class="blocks-meta-list__label" data-blocks-part="meta-list-label">Role</span></dt>
    <dd class="blocks-meta-list__value" data-blocks-part="meta-list-value">Product Design Lead</dd>
  </div>
  <div class="blocks-meta-list__pair" data-blocks-part="meta-list-pair">
    <dt class="blocks-meta-list__term" data-blocks-part="meta-list-term"><span class="blocks-meta-list__label" data-blocks-part="meta-list-label">Years</span></dt>
    <dd class="blocks-meta-list__value blocks-meta-list__value--tabular blocks-tabular" data-blocks-part="meta-list-value">2019–2024</dd>
  </div>
</dl>
```

The icon-term form of a `<dt>`, for the same hand-written path:

```html
<dt class="blocks-meta-list__term blocks-meta-list__term--icon" data-blocks-part="meta-list-term"><span class="blocks-meta-list__icon" data-blocks-part="meta-list-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="…" /></svg></span><span class="blocks-meta-list__label blocks-visually-hidden" data-blocks-part="meta-list-label">Narration</span></dt>
```

Wire the hand-written path into your build so a stripped meta list refuses to
build (see Accessibility → build guards):

```ts
import { assertMetaListMarkup } from '@/components/blocks/meta-list/guards';

// wherever you load content, e.g. per collection entry:
assertMetaListMarkup(entry.body, `src/content/projects/${entry.id}.md`);

// component-capable content (.mdx) runs the same guard with format "mdx",
// which refuses hand-written meta-list markup outright — there the component
// is available, and only the component runs the empty-label and
// focusable-icon refusals:
assertMetaListMarkup(entry.body, `src/content/projects/${entry.id}.mdx`, 'mdx');
```

## Props

| Name    | Type         | Default      | Description                                                        |
| ------- | ------------ | ------------ | ------------------------------------------------------------------ |
| `items` | `MetaItem[]` | — (required) | The pairs, in the order they should be read. An empty array (or one whose values are all empty) renders nothing at all — no empty `<dl>`, no stray rules. |
| `class` | `string`     | —            | Extra classes on the root, appended after the component's own.      |

`MetaItem`:

| Field       | Type                      | Default      | Description                                                     |
| ----------- | ------------------------- | ------------ | ----------------------------------------------------------------- |
| `label`     | `string`                  | — (required) | The term. Always document text. Empty is a build error.           |
| `value`     | `string`                  | — (required) | The fact, written exactly as it should read. **Empty or whitespace drops the whole pair** — that is the feature, not a fallback. |
| `tabular`   | `boolean`                 | `false`      | Lining figures for the value. Use for years, counts, versions, durations — anything that should line up down a column. |
| `icon`      | `string`                  | —            | Names a slot that draws the term as a glyph instead of setting it in type. The label stays as document text either way. An `icon` whose slot was never passed is a build error, as is two items naming the same slot. |
| `iconLabel` | `'hidden' \| 'visible'`   | `'hidden'`   | Whether the label stays visible beside the glyph. Only read with `icon`; supplying it without one is a build error rather than a silently ignored prop. |

**Strings.** There are none. Every string this component renders is the
author's own `label` and `value` text, so conventions §6 is satisfied by
containing no UI strings rather than by an options bag pretending to be one
(the same property `tabs` documents in DECISIONS entry 8). Nothing here needs
translating that the content does not already carry.

## Anatomy

```text
dl.blocks-meta-list                             data-blocks-part="meta-list"
└── div.blocks-meta-list__pair                  data-blocks-part="meta-list-pair"      (one grid cell)
    ├── dt.blocks-meta-list__term               data-blocks-part="meta-list-term"
    │   ├── span.blocks-meta-list__icon         data-blocks-part="meta-list-icon"      (only with `icon`; aria-hidden)
    │   └── span.blocks-meta-list__label        data-blocks-part="meta-list-label"     (+ .blocks-visually-hidden beside a glyph)
    └── dd.blocks-meta-list__value              data-blocks-part="meta-list-value"     (+ --tabular + .blocks-tabular with `tabular`)
```

Terms carry `.blocks-meta-list__term--icon` when a glyph draws them. It is a
themer hook and nothing more: the print restore below keys on the label's own
`.blocks-visually-hidden` class — the class that hides the word is the class
that gives it back — so a hand-written `<dt>` that drops the modifier still
prints its term.

The `<div>` wrappers are valid `<dl>` children by the HTML standard (a `dl`
may contain `div`s each wrapping a `dt`/`dd` group) and they are what makes a
pair one grid cell — which is what lets the strip reflow from four columns to
two to one without a term ever separating from its value.

## Theming

Component-local tokens (the per-instance API):

| Token                                | Default                | Description                                                            |
| ------------------------------------ | ---------------------- | ------------------------------------------------------------------------ |
| `--blocks-meta-list-margin-block`    | `--blocks-space-8`     | Block margins on the root. Collapsing margins mean an existing prose flow gap wins where it is larger; unlayered consumer flow rules beat the layer outright. |
| `--blocks-meta-list-column`          | `8rem`                 | The narrowest a column may be before `auto-fit` drops one. Raise it for longer terms. |
| `--blocks-meta-list-row-gap`         | `--blocks-space-5`     | Gap between wrapped rows of pairs.                                       |
| `--blocks-meta-list-column-gap`      | `--blocks-space-6`     | Gap between columns.                                                     |
| `--blocks-meta-list-term-size`       | `--blocks-fs-meta`     | Term type size. The source system used `--blocks-fs-micro` (11px); the kit steps up one because 11px tracked type is at the floor of comfortable for the only text that says what the value means. Set it back with one line. |
| `--blocks-meta-list-term-transform`  | `--blocks-label-transform` (`none`) | The term's casing, for this strip alone; it falls through to the kit-wide label casing, which is `none`. **Not a visual-only knob:** Chrome computes accessible names and StaticText runs from rendered text, so `uppercase` here is heard as well as seen — "Role" reaches the platform as "ROLE", and no attribute can rename a text run. The whole argument is on `--blocks-label-transform` in `@blocks-md/core`'s `tokens.css`. |
| `--blocks-meta-list-value-size`      | `--blocks-fs-small`    | Value type size.                                                         |
| `--blocks-meta-list-icon-size`       | `1.3em`                | Glyph box, in em so it tracks the term. Larger than 1em on purpose: a mark drawn at cap height beside words with stems and counters to hold them up reads as a smudge. |
| `--blocks-meta-list-icon-gap`        | `--blocks-space-2`     | Space between glyph and label — visible only when `iconLabel: 'visible'` or in print. |

Every element carries a `data-blocks-part` hook (`meta-list`,
`meta-list-pair`, `meta-list-term`, `meta-list-icon`, `meta-list-label`,
`meta-list-value`). Example — a strip that runs quieter inside a sidebar:

```css
.project-rail [data-blocks-part='meta-list'] {
  --blocks-meta-list-column: 6rem;
  --blocks-meta-list-term-size: var(--blocks-fs-micro);
}

.project-rail [data-blocks-part='meta-list-value'] {
  font-size: var(--blocks-fs-meta);
}
```

A slotted SVG should paint with `currentColor` (the stylesheet sets
`fill: currentColor` on a direct `<svg>` child), which is what keeps the mark
visible in both themes and under forced colours without the component knowing
anything about your icon set.

## Accessibility

**Semantics.** A real `<dl>` with `<dt>`/`<dd>` pairs, zero ARIA. That is the
entire mechanism: "Role" reaches assistive technology as the term whose
description is "Product Design Lead", rather than as a string that happens to
be painted above it. Four labelled `<div>`s in a grid look identical on
screen and reach a screen reader as eight unrelated fragments; the build
guard refuses that shape on both authoring paths rather than trusting a code
review to catch it.

When a glyph draws the term, the term still has exactly one name and it is a
word: the label is rendered as visually hidden document text and the glyph's
wrapper is `aria-hidden="true"`, so nothing the icon carries (a `<title>`, an
`alt`) can join the term as a second, weaker name. This is deliberately not
the source system's design, which put the word in a hover/focus tooltip — a
tooltip owes WCAG 1.4.13 (dismissable, hoverable, persistent), and an
unverifiable tooltip is worse than no tooltip. Document text needs no such
verification: it composes into the accessible name, survives machine
translation, and prints.

**Keyboard.**

| Key | Result                                                                                                 |
| --- | -------------------------------------------------------------------------------------------------------- |
| —   | The meta list adds nothing focusable. It is static text; nothing here traps, moves, or reorders focus. |

If you need a link in the strip, put it in a *value* — never in the icon
slot, which is inside an `aria-hidden` subtree (the build guard refuses it).

**Screen reader behaviour.** Read in document order, pair by pair. Each term
is announced as a definition-list term and each value as its description;
most screen readers also announce the list and its length on entry ("list
with 4 items"), which is the count a reader uses to decide whether to step
through the strip or skip it. `tabular: true` is `font-variant-numeric` —
purely visual, the underlying text is the value as written. The term's casing
is not in that category and the kit stopped treating it as though it were: it
is announced in the case you authored, because `text-transform` reaches the
accessibility tree (see `--blocks-meta-list-term-transform` above). Icon terms
are indistinguishable from text terms in this reading, which is the point.

**Print.** Nothing is hidden and nothing rearranges, so there is nothing to
restore — but two print rules exist for paper's own failure modes: a pair
never breaks across a page, and the visually hidden word of an icon term is
**restored to visible text** beside the glyph. Paper has no accessibility
tree, and a printed mark with nothing saying what it means is a fact with no
name. The restore selects the label's `.blocks-visually-hidden` class rather
than the term's `--icon` modifier, so it cannot be lost by a hand-written
`<dt>` that dropped a class no guard counts, and it is a true no-op on a term
whose word is already visible.

**Forced colours.** Inks collapse into `CanvasText`, which costs nothing —
the visual hierarchy here carries no meaning, the `<dl>` does. The strip's
top and bottom rules are pinned to `CanvasText` so a consumer's
`--blocks-rule: transparent` cannot delete the block's boundary in the mode
where the planes that visually set it apart are already flattened. The icon
wrapper restates `color: CanvasText`, so a `currentColor` glyph stays
visible; a glyph with hard-coded fills is pictured content the kit does not
own, which is exactly why the word beside it is document text.

**What the build guards enforce.** `assertMetaItems(items)` runs in the
component's frontmatter and throws at build time — naming the offending item
by its label and printing the fix — when:

- `label` is missing, empty, or whitespace (a value with no term);
- `value` is not a string;
- `icon` names a slot that was never passed (the source system's refusal,
  kept: the term would otherwise fall through to nothing at all);
- two items name the same icon slot (a slot is drawn once; the second item
  would duplicate the first one's markup, ids included, or render nothing);
- `iconLabel` is set on an item with no `icon` — a prop that would be
  silently ignored.

`assertIconSlot()` then runs per icon term over the slot's *rendered* HTML —
the reason the component renders slots to strings rather than emitting a bare
`<slot />` — and refuses a slot that drew nothing, and a slot containing
anything focusable: a link (`<a href>` *and* SVG's legacy `<a xlink:href>`,
which every engine still honours and older exporters still write), a button, a
form control, an embedded document, a `details`, a media player with controls,
a non-negative `tabindex` in any quoting, or a `contenteditable` region. A focusable element inside an `aria-hidden` subtree
is reachable by Tab and absent from the accessibility tree at once — a tab
stop with no name (WCAG 4.1.2).

For hand-written markup, `assertMetaListMarkup(body, file, format?)` in its
default `"md"` form refuses a root that is not a `<dl>`, a term that is not a
`<dt>` or a value that is not a `<dd>`, a body whose term and value counts
disagree, a term with no label span, an icon wrapper missing
`aria-hidden="true"`, and more icons than there are terms to hold them. With
`format: "mdx"` it instead refuses hand-written meta-list markup entirely and
points at `<MetaList>`: MDX passes literal HTML straight through, so the
counting checks are the weaker half of the contract there. Every message
names the file, gives a line number where one is meaningful, and prints the
fix. Fenced and inline code are stripped first, so documenting these copy
blocks in a post does not trip the rules.

**Support matrix.**

| AT / Browser          | Status           |
| --------------------- | ---------------- |
| NVDA / Firefox        | not yet verified |
| JAWS / Chrome         | not yet verified |
| VoiceOver / Safari    | not yet verified |
| TalkBack / Chrome     | not yet verified |

Definition lists are one of the areas where screen readers historically
differed most (whether `<div>`-wrapped groups are announced, whether the item
count includes terms and values separately). Treat the rows above as the
verification plan, not as a claim.

## Anti-patterns

- **Do not rebuild the strip out of `<div>`s.** A grid of labelled divs is
  pixel-identical and reaches a screen reader as a run of unrelated strings —
  "Role", "Product Design Lead", "Years", "2019–2024" — with nothing saying
  which belongs to which. This is the failure the component exists to
  prevent, which is why the `<dl>` is a build error to lose on either
  authoring path.
- **Do not put meaning in the glyph alone.** The icon is `aria-hidden` by
  contract, and it is the second channel, never the only one (WCAG 1.4.1). If
  a term cannot be said in a word, it is not ready to be an icon.
- **Do not put a link, button, or tooltip trigger in the icon slot.** It
  would be a tab stop inside an `aria-hidden` subtree — focusable and
  nameless at the same time. The guard refuses it. Put the link in the value,
  or in the prose around the strip.
- **Do not replace the label with a `title` attribute or a hover tooltip.**
  That is the source system's pattern this port deliberately dropped: a
  tooltip owes WCAG 1.4.13, is unreachable by touch, and prints as nothing.
  The word is document text in every configuration.
- **Do not pass a placeholder for a missing fact** — `'—'`, `'N/A'`,
  `'TBD'`. Empty values drop the pair on purpose; a column headed Platforms
  with an em dash under it is a fact the page does not have, formatted as
  though it did, and every reader pays the scan cost.
- **Do not use the meta list for anything interactive.** Filters, toggles,
  and links-as-facts belong in a list of controls. This is a strip of static
  facts, and its zero-tab-stop property is one of the things that makes it
  cheap to put at the top of every article.
