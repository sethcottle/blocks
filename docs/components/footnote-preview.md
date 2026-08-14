---
name: footnote-preview
title: Footnote Preview
description: Upgrades the GFM footnotes remark-gfm already emits — renames each reference to an accessible "Footnote 1" and previews the note in a top-layer hover/focus panel; with JavaScript off the footnotes are plain working jump links.
category: content
a11y_summary: References get real accessible names as document text (not aria-label); the preview panel is aria-hidden with nothing focusable inside, meets WCAG 1.4.13 (dismissible, hoverable, persistent), and the no-JS state is fully functional GFM footnotes.
---

# Footnote Preview

Renders **nothing**. It ships one stylesheet and one behavior that upgrade the
footnote markup your Markdown pipeline already emits: styled note list and
backrefs, `:target` marking for both directions of the jump, real accessible
names on the references, and a top-layer panel that previews a note on hover
or focus so the reader never leaves the sentence.

**The progressive enhancement story is the component.** With JavaScript
blocked — or on a browser without the Popover API — there is no panel, no
dead trigger, and no attribute doing nothing, because none of them were ever
in the HTML. What remains is standard GFM footnote output: a reference that
is a real link to its note, and a note with a real link back. That round trip
is complete and correct on the served HTML alone; everything this component
adds is an upgrade to it.

## Install

```bash
npx shadcn@latest add @blocks/footnote-preview
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/footnote-preview/` into your project (e.g.
`src/components/blocks/footnote-preview/`) and install the behavior package:

```bash
pnpm add @blocks-md/core
```

Load the core stylesheet once per site (tokens + base, with the kit's cascade
layer order):

```css
@import "@blocks-md/core/styles/blocks.css";
```

## Usage

Astro, with the build guard deciding whether the runtime ships at all — a
page with no footnotes sends zero preview bytes:

```astro
---
import { getEntry, render } from "astro:content";
import FootnotePreview from "../components/blocks/footnote-preview/FootnotePreview.astro";
import { assertFootnotes, stripFootnoteHeading } from "../components/blocks/footnote-preview/guards";

const entry = await getEntry("posts", Astro.params.id);
const { Content, headings } = await render(entry);

/* Throws at build time on silent footnote mistakes (see Accessibility);
   returns whether the body has any footnote at all. */
const hasFootnotes = assertFootnotes(entry.body, `src/content/posts/${entry.id}.md`);
---

<TableOfContents headings={stripFootnoteHeading(headings)} />
<Content />
{hasFootnotes && <FootnotePreview />}
```

Any other framework (or plain HTML rendered from GFM): skip the skin and call
the behavior directly — it operates on the document, not on a wrapper
element:

```ts
import footnotePreview from "@blocks-md/core/behaviors/footnote-preview";
import "@blocks-md/core/styles/blocks.css";
// plus the component CSS from the registry item

footnotePreview();
```

Localized:

```ts
footnotePreview({
  strings: {
    referencePrefix: "Fußnote ",
    panelIndex: (marker) => `Anmerkung ${marker}`,
  },
});
```

The Astro skin's own `<script>` calls `footnotePreview()` with the English
defaults; a bundled script cannot receive server props, so to localize,
replace that script with your own module carrying your `strings` (the CSS
import stays). Options are first-call-wins: the first `footnotePreview()`
call on the page installs the listeners and fixes the strings.

## Props

The Astro skin takes no props — it renders nothing and delegates everything
to the behavior. The behavior's options object is the full surface:

| Name | Type | Default | Description |
| --- | --- | --- | --- |
| `strings.referencePrefix` | `string` | `"Footnote "` | Visually hidden text inserted into each reference **before** the visible number, making the accessible name "Footnote 1". Document text, not `aria-label`, so it survives machine translation. Include trailing space. |
| `strings.referenceSuffix` | `string` | `""` | Visually hidden text inserted **after** the number, for languages that postfix the noun. |
| `strings.panelIndex` | `(marker: string) => string` | `` (m) => `Note ${m}` `` | Caption at the top of the panel. Visual-only (the panel is `aria-hidden`). |
| `gap` | `number` | `8` | Px between reference and panel. |
| `edge` | `number` | `8` | Px clearance kept from the viewport edge. |
| `grace` | `number` | `180` | Ms before pointer-out closes the panel; crossing into the panel cancels it. |
| `visuallyHiddenClass` | `string` | `"blocks-visually-hidden"` | Class for the injected name spans. The component CSS also restates the hidden treatment on the span's `data-blocks-part`, so partial adoption of core styles cannot make the name visible. |

## Anatomy

### What the pipeline must emit (the GFM footnote DOM contract)

This component owns no markup of its own; it enhances the output of
`remark-gfm` / `mdast-util-to-hast` footnotes — which is what Astro emits for
both `.md` (native processor) and `.mdx`, byte-identically. The expected
shape, with defaults:

```html
<!-- in the sentence -->
<sup>
  <a href="#user-content-fn-1" id="user-content-fnref-1"
     data-footnote-ref aria-describedby="footnote-label">1</a>
</sup>

<!-- at the end of the document -->
<section data-footnotes class="footnotes">
  <h2 class="sr-only" id="footnote-label">Footnotes</h2>
  <ol>
    <li id="user-content-fn-1">
      <p>The note text.
        <a href="#user-content-fnref-1" data-footnote-backref
           class="data-footnote-backref" aria-label="Back to reference 1">↩</a>
      </p>
    </li>
  </ol>
</section>
```

The CSS selects the `data-footnote-*` attributes and
`section[data-footnotes]`; the behavior selects `a[data-footnote-ref]`. If
you configure `mdast-util-to-hast`'s footnote options away from these
defaults (`footnoteLabelTagName` other than `h2`, a changed `clobberPrefix`),
adjust the heading selector in the CSS to match; everything keyed on the
`data-*` attributes is unaffected.

### What the behavior adds

Per reference (after enhancement, gated on `data-blocks-ready`):

```html
<a href="#user-content-fn-1" data-footnote-ref
   data-blocks-ready="true"
   data-blocks-part="footnote-preview-ref"
   data-blocks-footnote-marker="1">
  <span class="blocks-visually-hidden"
        data-blocks-part="footnote-preview-ref-label">Footnote </span>1</a>
```

The panel, built once per document on first open, appended to `<body>`:

```html
<div class="blocks-footnote-peek" popover="manual" aria-hidden="true"
     data-blocks-part="footnote-preview-panel">
  <span class="blocks-footnote-peek__index"
        data-blocks-part="footnote-preview-panel-index">Note 1</span>
  <div class="blocks-footnote-peek__body"
       data-blocks-part="footnote-preview-panel-body"><!-- note clone --></div>
</div>
```

### All `data-blocks-part` names

| Part | Element |
| --- | --- |
| `footnote-preview-ref` | each footnote reference `<a>` |
| `footnote-preview-ref-label` | injected visually hidden name span(s) |
| `footnote-preview-notes` | `section[data-footnotes]` |
| `footnote-preview-label` | the generated "Footnotes" `<h2>` |
| `footnote-preview-list` | the notes `<ol>` |
| `footnote-preview-note` | each note `<li>` |
| `footnote-preview-backref` | each back link |
| `footnote-preview-panel` | the preview panel root |
| `footnote-preview-panel-index` | the "Note 1" caption |
| `footnote-preview-panel-body` | the cloned note content |

Parts on pipeline-emitted elements are stamped by the behavior, so they exist
only after enhancement — the stylesheet deliberately selects the served
`data-footnote-*` attributes instead, so the served state renders without
JavaScript. Treat the parts as your theming hooks, the GFM attributes as the
rendering contract.

## Theming

Component-local tokens (set them on `:root`, or on `body` — the panel is
appended to `<body>`):

| Token | Default | Description |
| --- | --- | --- |
| `--blocks-footnote-peek-width` | `min(22rem, calc(100vw - 2 * var(--blocks-gutter)))` | Panel inline size. |
| `--blocks-footnote-peek-max-block-size` | `40vh` | Panel max height; longer notes scroll inside the panel. |
| `--blocks-footnotes-indent` | `2rem` | Indent of the notes list. Two things measure against it — the ordinals sit inside it, and the targeted note's accent bar is pinned to its far edge — so changing it moves both together and they stay out of each other's way. Shrinking it below about `1.5rem` puts the bar back under two-digit ordinals. |

Example, via a part:

```css
[data-blocks-part="footnote-preview-panel"] {
  --blocks-footnote-peek-width: 26rem;
}

[data-blocks-part="footnote-preview-backref"] {
  border-radius: var(--blocks-radius-pill);
}
```

Your rules need no `!important` and no specificity games: all component CSS
lives in `@layer blocks.components`, so any unlayered consumer rule wins.

Note for scoped-token setups: if you declare the kit's tokens on a `.blocks`
wrapper rather than `:root`, add the class to `<body>` too — the panel lives
there, outside your wrapper. (Every colour in the component CSS carries a
system-colour fallback, so even unthemed it degrades to readable, not to
invisible.)

## Accessibility

### Semantics

- **References are named as document text.** GFM emits a reference whose
  accessible name is the bare number — "1, link" tells a screen reader user
  nothing. The behavior inserts a visually hidden span so the name becomes
  "Footnote 1". Text rather than `aria-label` because text survives machine
  translation and composes into accessible names; the visible label ("1") is
  contained in the name, satisfying WCAG 2.5.3. The pipeline's
  `aria-describedby` (pointing at the "Footnotes" heading) is removed at the
  same time — keeping it would announce "Footnote 1, Footnotes".
- **The panel is `aria-hidden` and deliberately NOT `inert`.** It duplicates
  a note the reference already links to; exposing it would announce the same
  sentence twice. `inert` was tried and measured wrong: an inert subtree is
  not hit-testable, so the pointer could never reach the panel
  (`elementFromPoint` at the panel's centre returned the article beneath it)
  and a long note could not scroll. `aria-hidden` is only safe because the
  behavior strips everything focusable from the clone — `href` off links,
  `tabindex` off anything, `disabled` onto form controls — so the hidden
  subtree contains nothing the keyboard can land on.
- **Nobody is offered less.** The panel is a convenience for sighted pointer
  and keyboard users; the reference is a real link to the real note, the note
  links back, and both directions are marked on arrival by CSS `:target`
  rules with two channels each (accent **and** thickness/bar — WCAG 1.4.1),
  script or no script.
- **Content on hover or focus (WCAG 1.4.13):** dismissible — Escape closes
  the panel without moving pointer or focus, and does not re-open until focus
  leaves and returns; hoverable — a 180 ms grace timer lets the pointer cross
  the gap, and entering the panel cancels the close; persistent — the panel
  stays until hover/focus leaves, Escape, scroll, or an outside click.
- **The generated "Footnotes" heading is made visible**, styled down to a
  micro label — but not into capitals, which is what the kit used to do here
  and what put "FOOTNOTES" in the heading rotor. A reader scrolling past the
  last paragraph needs to know why the numbering restarted; a heading only
  assistive technology can reach tells half the audience. It stays an `<h2>`
  so the outline is honest.
- Touch never opens the panel — a tap goes straight to the note, as a link
  should. Without the Popover API, the panel is not offered at all (no
  fallback positioning that could be clipped); the naming pass still runs.

### Keyboard

| Key | Where | Result |
| --- | --- | --- |
| `Tab` / `Shift+Tab` | into a reference | Panel opens beside it (focus does not move into the panel — there is nothing focusable inside). |
| `Enter` | on a reference | Follows the link to the note in the list, which is marked on arrival. |
| `Escape` | while a panel is open | Closes it; the same reference will not re-open it until focus leaves and returns. Not `preventDefault`ed — Escape may belong to an outer control too. |
| `Tab` | away from the reference | Panel closes after the grace period. |
| `Enter` | on a backref | Returns to the reference, which is marked on arrival. |

### Right-to-left

The panel hangs from the reference's **inline start** — its left edge in a
left-to-right passage, its right edge in a right-to-left one — and is then
clamped inside the viewport as before. The panel itself is `position: fixed`,
so the offsets written to it stay physical; what the writing direction changes
is which edge of the reference the panel is lined up with. Aligning the left
edge in both would hang an RTL panel off the far end of the word it belongs to,
and for a reference near the right of the viewport it would hit the clamp
instead of landing under its own note. Measured in Chrome on a `dir="rtl"`
fixture, 1085 px wide: a reference at x = 1037–1053 opened a 352 px panel whose
right edge landed at 1053 — flush with the reference, delta 0 — where the
physical-left version would have been clamped 336 px away. The direction is
read from the reference at the moment of placement, never cached and never
taken from the document, because this behavior enhances every reference on the
page from one place and a quoted passage may run the other way. The block-axis
rule (below by default, above when below does not fit) is unchanged: direction
does not mirror the block axis.

### Screen reader behavior

A reference announces as "Footnote 1, link" (name via document text). The
panel never announces: it is `aria-hidden`, contains nothing focusable, and
duplicates content the reference already links to. The note list is a real
`<ol>` under a real `<h2>`; backrefs keep the pipeline's own names ("Back to
reference 1", "Back to reference 1-2").

### What the build guards enforce

`assertFootnotes(body, file)` fails the build — naming the file and line and
printing the fix — on the five footnote mistakes that otherwise render
silently: a reference with no definition (renders as literal `[^1]` in the
sentence), a definition nobody cites (the note vanishes from the page), the
same id defined twice (the second note is dropped), an id containing
whitespace (not footnote syntax; renders literally), and hand-written
footnote HTML (collides with the generated list's ids, sending backrefs to
the wrong reference). Ids are compared case-insensitively because both
pipelines resolve them that way. `stripFootnoteHeading(headings)` keeps the
generated heading out of your contents rail.

### Support matrix

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome Android | not yet verified |

## Anti-patterns

- **Don't make the panel `inert`.** It reads like the tidier way to remove it
  from the accessibility tree, and it silently breaks the feature: an inert
  subtree is not hit-testable, so the pointer travelling reference → panel
  never fires `pointerenter`, the grace timer expires, and the note vanishes
  at the exact moment the reader reaches for it. Long notes also become
  unscrollable.
- **Don't leave `href` (or anything focusable) inside the `aria-hidden`
  panel.** That is the aria-hidden-container-with-focusable-children
  failure: keyboard users land on controls a screen reader cannot see. The
  behavior strips `href` and `tabindex` and disables form controls in the
  clone; keep that if you fork it.
- **Don't switch the popover to `auto`.** Light dismiss sounds free, but the
  platform closes an auto popover on any `pointerdown` — including the one on
  the reference that is opening it — turning a click on a footnote number
  into a race. `manual` keeps Escape/scroll/outside-click as testable
  listeners this component owns.
- **Don't call `showPopover()` unconditionally.** It throws
  `InvalidStateError` on a popover that is already showing — which is exactly
  the state a pointer moving panel → reference re-enters it in. Guard with
  `:popover-open` (the shipped behavior does).
- **Don't rename references with `aria-label`, and don't leave
  `aria-describedby` behind.** An `aria-label` is invisible to machine
  translation, so a translated page announces English names; a kept
  description announces "Footnote 1, Footnotes" — the context the description
  provided is already inside the new name.
- **Don't do the rename at build time through an MDX component mapping.**
  It reaches `.mdx` only; `.md` content is never handed a `components` prop,
  so half your content keeps the bare-number names. One runtime pass over the
  emitted HTML reaches both pipelines identically.
- **Don't close on scroll without exempting the panel's own scroll.** Any
  document or container scroll must close a fixed panel (it does not travel
  with its anchor), and a capture-phase listener is how you see nested
  scrollers — but that listener also sees the panel scrolling internally,
  and closing there makes every note taller than the panel vanish at the
  first wheel tick, exactly for the readers who most need the overflow.
- **Don't position the panel in-flow instead of the top layer.** The first
  ancestor with `overflow` clips it — concretely, a footnote reference inside
  a table whose wrapper scrolls horizontally gets a decapitated panel — and a
  sticky rail in the margin will collide with it at some width. The top layer
  makes both impossible by construction.
- **Watch an unlayered `.sr-only`.** The pipeline puts `class="sr-only"` on
  the generated "Footnotes" heading. This component's stylesheet deliberately
  makes that heading visible, but it lives in `@layer blocks.components`, and
  unlayered CSS beats layered CSS: if your project defines `.sr-only`
  unlayered (Tailwind setups often do), your utility wins and the heading
  disappears for sighted readers — while still announcing to screen readers,
  the exact asymmetry the visible heading exists to prevent. Restate the
  un-hide in your own (unlayered) CSS, or accept a hidden heading knowingly.
- **Don't gate the note list or references on `data-blocks-ready`.** Nothing
  in this component may be hidden pending JavaScript: the ready attribute
  exists as an idempotency gate for the naming pass, not as a render gate.
  The served GFM footnotes are the product; the script only improves them.
