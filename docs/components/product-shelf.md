---
name: product-shelf
title: Product shelf
description: A row of product recommendations on a native horizontal scroller — one tab stop named by the shelf's own heading, arrow keys from the platform, Home and End from the runtime, and the tab stop removed again when the cards fit. Never advances on its own; no wheel hijack, ever.
category: content
a11y_summary: The scroll viewport is a focusable, named, described group in the SERVED HTML — the WCAG 2.1.1 repair most cards on a shelf need, because most of them are not links — and the runtime only ever removes it (never while it holds focus) when there is nothing to scroll; the Home/End sentence is appended to the description only once those keys work.
---

## Install

```bash
npx shadcn@latest add @blocks/product-shelf
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/product-shelf/` into your project
(conventionally `src/components/blocks/product-shelf/`) — `ProductShelf.astro`,
`product-shelf.css`, and `guards.ts` travel together. The component paints
inside `@layer blocks.components` and consumes `--blocks-*` tokens, so
`@blocks-md/core`'s entry stylesheet must be imported once per site (usually
in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

The skin imports its behavior itself; hand-written markup imports it once per
page:

```astro
<script>
  import '@blocks-md/core/behaviors/product-shelf';
</script>
```

The shelf holds [product cards](./product-card.md), but it does not import
them: it sizes and scrolls whatever list items you put in it.

## Usage

Astro (or MDX with the component available):

```astro
---
import ProductShelf from '@/components/blocks/product-shelf/ProductShelf.astro';
import ProductCard from '@/components/blocks/product-card/ProductCard.astro';
---

<ProductShelf heading="Power" disclosure>
  <ProductCard as="li" headingLevel={3} heading="Anker 737 Power Bank"
    url="https://example.com/anker-737" relationship="affiliate" disclosedBy="shelf"
    reason="24,000 mAh with a 140W USB-C port." />
  <ProductCard as="li" headingLevel={3} heading="Nitecore NB10000 Gen 3"
    url="https://example.com/nb10000" relationship="affiliate" disclosedBy="shelf"
    reason="Carbon fibre, 150g." />
</ProductShelf>
```

Cards must be `as="li"`: the track is a `<ul role="list">`, which is what
tells a reader how many products are on the shelf before they start through
them.

**The shelf discloses for the row, once.** Bare `disclosure` takes the kit's
group wording; a string is your own. Each card that the sentence covers says
`disclosedBy="shelf"`, and a shelf carrying such a card while declaring
nothing fails the build — the cards cannot print a sentence of their own to
fall back on (DECISIONS 27). A card whose arrangement the row's sentence does
*not* cover — a gift among affiliate links — takes
`disclosedBy="description"` and writes its own words into its `reason`.

**A shelf the prose already names.** `label` renders the identical heading
element, visually hidden — the outline still has it, the scroll region is
still named by it, and nothing is drawn:

```astro
<ProductShelf label="Desk">…</ProductShelf>
```

**Heading level.** Default `2`; pick the one that sits under whatever heading
introduces this part of the article:

```astro
<ProductShelf heading="Power" headingLevel={3}>…</ProductShelf>
```

**Card heights.** Every card in the row is as tall as the tallest by default,
because a row of equal cards is what reads as a set. The height a stretched
card gains is trailing space below its last fact, not a hole in its middle —
that distinction is the whole of DECISIONS 26. `hug` turns the stretch off for
a row of deliberately uneven entries:

```astro
<ProductShelf heading="Odds and ends" hug>…</ProductShelf>
```

**Anything, not only cards.** The layout arithmetic and the focus reveal both
address the track's direct children, so a shelf carries whatever you give it:

```astro
<ProductShelf heading="Reading">
  <li class="my-book-card">…</li>
</ProductShelf>
```

### Plain markdown

Pipelines with no components hand-write the markup and call
`assertProductShelfMarkup(entry.body, file)` from the content loader:

```html
<blocks-product-shelf class="blocks-product-shelf" data-blocks-part="product-shelf"
                      data-blocks-disclosure-placement="below">
  <div class="blocks-product-shelf__head" data-blocks-part="product-shelf-head">
    <h2 id="shelf-power" class="blocks-product-shelf__heading" data-blocks-part="product-shelf-heading">Power</h2>
  </div>
  <div class="blocks-product-shelf__scroller" data-blocks-part="product-shelf-scroller">
    <div class="blocks-product-shelf__viewport" data-blocks-part="product-shelf-viewport"
         data-blocks-scroller role="group" tabindex="0"
         aria-labelledby="shelf-power" aria-describedby="shelf-power-hint">
      <ul class="blocks-product-shelf__track" data-blocks-part="product-shelf-track" role="list" data-blocks-shelf-track>
        <!-- product cards -->
      </ul>
    </div>
  </div>
  <p class="blocks-product-shelf__disclosure" data-blocks-part="product-shelf-disclosure">Paid links: if you buy through them, we earn a commission.</p>
  <span id="shelf-power-hint" class="blocks-product-shelf__hint blocks-visually-hidden"
        data-blocks-part="product-shelf-hint" data-blocks-scroll-hint
        data-blocks-scroll-keys="Home and End jump to its ends.">Scrolls sideways. While it is focused, the arrow keys scroll it.</span>
</blocks-product-shelf>
```

The step buttons are optional in hand-written markup: they are a pointer
convenience, and every card they can reach is reachable without them. Copy
them from the component if you want them — `<button type="button"
tabindex="-1" disabled data-blocks-shelf-step="-1">` inside an
`aria-hidden="true"` wrapper.

**One sentence for a row of marked cards has no hand-written form.**
`assertProductCardMarkup` reads one card at a time and knows nothing about
what encloses it, so a hand-written card that declares a relationship — by
`data-blocks-relationship`, or by `rel="sponsored"` on its link — carries its
own sentence, and the row-level line beside it would be a second disclosure
around the same links (see
[product-card → Plain markdown](./product-card.md#plain-markdown)). The
shelf's `<p>` above is therefore for a row whose cards do not each declare
one, and that shape costs the machine-readable half: no `rel="sponsored"`, so
the crawler is told nothing the reader was told. A row that really is one
relationship is the case for using the components, where `disclosedBy` and the
coverage check make one sentence and marked links the same arrangement.

## The served state, and what enhancement changes

**With JavaScript blocked, failed, or still in flight** this is a heading, a
focusable named horizontal scroller, and a list of real cards. Every product
is reachable by pointer and by keyboard; the arrow keys scroll a focused
scroll container without any script at all. The peeking next card — the
fractional `--blocks-product-shelf-per-view` — and the visible scrollbar both
say there is more, and both are true in a screenshot.

**The runtime adds** Home/End, the inline focus reveal, the two pointer step
buttons, and the edge fades — **and subtracts** the tab stop, the group role,
the region's name and its description on a shelf whose cards fit. That
direction is the contract (DECISIONS #16): a build cannot know whether the
cards fit, because that depends on the reader's viewport, font size and zoom,
all of which change while they read. So the served HTML carries the safe
superset, and enhancement can only take away an affordance that had nothing to
do.

**One sentence is added rather than subtracted**, and it is added to a
description rather than to a control. Home and End are block-axis keys that
the browser hands to the document on an inline-axis scroller — pressing End on
a focused shelf jumped to the foot of the page — so they do not work until the
runtime implements them. The served hint therefore promises only the arrow
keys, and the runtime appends `data-blocks-scroll-keys` once the sentence is
true. The text comes from the document, so a translator owns it.

## Props

| name | type | default | description |
|---|---|---|---|
| `heading` | `string` | — | The shelf's name, rendered visibly as a real heading. Required unless `label` is passed. |
| `label` | `string` | — | The same heading element, visually hidden, for a shelf the prose above already names. Cannot be combined with `heading`. |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` | `2` | The heading element to render. There is deliberately no `"none"`. |
| `disclosure` | `string \| boolean` | — | One disclosure for the whole row, printed once — beneath it by default, see `disclosurePlacement`. `true` takes the kit's group wording; a string is your own; empty is a build error. Member cards then set `disclosedBy="shelf"` — see [product-card](./product-card.md#where-the-disclosure-lives). A shelf carrying such a card while declaring nothing fails the build, because the card prints no sentence of its own to fall back on. |
| `disclosurePlacement` | `"below" \| "above"` | `"below"` | Which side of the row the shelf's disclosure sits on. `"above"` is the stricter reading of "clear and conspicuous" — every link the sentence covers comes after it in the DOM and on screen. `"below"` keeps it adjacent but puts the heading and the products first, which is the shape most editorial shelves take. Both are one line, touching the row, in reading order, at reading size; neither is fine print. |
| `hug` | `boolean` | `false` | Let each card be only as tall as its own content. Off by default: a row of equal cards is what reads as a set, and ragged bottoms look like a mistake before they look like a choice. The height a stretched card gains is *trailing* space below its last fact, not a hole in its middle — see `--blocks-product-card-facts-push`. Turn `hug` on for a row of deliberately uneven entries. |
| `strings` | `Partial<ProductShelfStrings>` | English defaults | See below. |
| `class` | `string` | — | Added to the root element. |

### Strings

The behavior holds no strings — every word is served document text — so the
surface lives in `guards.ts` (DECISIONS #16). Merged one key at a time, so an
explicit `undefined` cannot clobber a default. Both are build-checked for
emptiness.

| key | default |
|---|---|
| `scrollHint` | `"Scrolls sideways. While it is focused, the arrow keys scroll it."` — must be true **without** JavaScript, because it ships in the served HTML |
| `scrollKeys` | `"Home and End jump to its ends."` — appended by the runtime once those keys work |

## Anatomy

```
blocks-product-shelf.blocks-product-shelf        [data-blocks-part="product-shelf"]
│  data-blocks-ready        (runtime attached)
│  data-scrollable          (there is somewhere to go)
│  data-overflow-start / data-overflow-end
│  data-blocks-hug                  present when hug is set
│  data-blocks-disclosure-placement below | above  (only when a disclosure is set)
├─ div.blocks-product-shelf__head                [product-shelf-head]
│  ├─ h2.blocks-product-shelf__heading           [product-shelf-heading]   id → labelledby
│  └─ div.blocks-product-shelf__nav              [product-shelf-nav]       aria-hidden
│     └─ button.blocks-product-shelf__step ×2    [product-shelf-step]      tabindex="-1", disabled
│        └─ svg.blocks-product-shelf__caret      [product-shelf-caret]
├─ div.blocks-product-shelf__scroller            [product-shelf-scroller]  holds the edge fades
│  └─ div.blocks-product-shelf__viewport         [product-shelf-viewport]
│        data-blocks-scroller role="group" tabindex="0"
│        aria-labelledby → heading  aria-describedby → hint
│     └─ ul.blocks-product-shelf__track          [product-shelf-track]
│           role="list" data-blocks-shelf-track
│        └─ <slot />                             the cards, as list items
├─ p.blocks-product-shelf__disclosure            [product-shelf-disclosure]
│     when `disclosure` is set: after the scroller by default, between the
│     head and the scroller when disclosurePlacement="above" — one element
│     either way, so the two placements cannot drift apart
└─ span.blocks-product-shelf__hint               [product-shelf-hint]
      data-blocks-scroll-hint  data-blocks-scroll-keys="…"
```

The hint sits **outside** the group deliberately: inside, a screen reader
reading the region's contents linearly would meet the operating instructions
again as if they were one of the products.

The runtime's markup contract is four attributes: `data-blocks-scroller`
(the box that is measured and toggled), `data-blocks-scroll-hint` (the
description, hidden in lockstep with the tab stop), `data-blocks-scroll-keys`
(the sentence appended once it is true), and `data-blocks-shelf-track` (whose
direct children the focus reveal walks up to). `data-blocks-shelf-step` marks
a pointer step button.

## Theming

| token | default | what it does |
|---|---|---|
| `--blocks-product-shelf-per-view` | `1.35` → `2.35` (34rem) → `3.4` (64rem) | How many cards fit across. **Fractional on purpose** — the peeking next card is the shelf's primary "there is more" signal, and it is a layout fact rather than a rendered hint. Raise it if your shelf is wider than a reading column. |
| `--blocks-product-shelf-gap` | `--blocks-space-4` | Space between cards. Feeds the per-view arithmetic. |
| `--blocks-product-shelf-bleed` | `--blocks-space-2` | Focus-ring room at the track's ends and on the viewport's block axis. The head is padded by the same amount so the heading lines up with the first card. |
| `--blocks-product-shelf-fade` | `--blocks-space-8` | The width of each edge fade, and the `scroll-padding-inline` that keeps a focused card clear of one. One number, two mechanisms — the runtime reads it from the computed style. |
| `--blocks-product-shelf-fade-color` | `--blocks-bg-ground` | What the fades paint. Set it to whatever the shelf is sitting on: a fade in the wrong colour is a smear. |
| `--blocks-product-shelf-disclosure-gap` | `--blocks-space-3` | Space between the disclosure and the row, applied on whichever side `disclosurePlacement` puts it. |
| `--blocks-product-shelf-margin-block` | `--blocks-space-12` | Flow spacing. |
| `--blocks-product-shelf-print-basis` | `16rem` | Card width when the track wraps on paper. |

The three state attributes on the root — `data-scrollable`,
`data-overflow-start`, `data-overflow-end` — are public API. They exist only
while the behavior is attached, so anything you hang off them is ready-gated
by construction.

Contrast, computed against the kit's default palette for both themes
(light · dark) and recorded in `product-shelf.css`: heading `--blocks-ink` on
ground 19.80:1 · 18.97:1; step glyph `--blocks-ink-dim` on ground 8.45:1 ·
10.65:1, lifting to `--blocks-ink` on the hover plate 18.16:1 · 14.50:1; the
hover plate itself, `--blocks-bg-row` on ground, 1.09:1 · 1.31:1; the step's
hairline border `--blocks-rule` on ground is 1.26:1 in both themes —
non-informational furniture, no floor; the disabled step composited at 0.35
opacity measures 1.80:1 · 2.20:1 (inactive controls are exempt from the
contrast minima, and forced colours carries the state as `GrayText` instead,
where opacity would not survive).

**The hover plate is `--blocks-bg-row`, and that is a re-theme correction
rather than a preference.** It used to be `--blocks-bg-raised`, which was a
tint above the ground until shadcn's light theme made `--card` and
`--background` the same white: at 1.00:1 the plate simply did not paint, and
one of the hover's three channels was gone in one theme. `--blocks-bg-row` is
the token whose documented role *is* the hover surface, and it paints in both.
The plate was never the strongest channel anyway — the glyph stepping
`--blocks-ink-dim` → `--blocks-ink` is — and a pointer-only affordance owes
nothing under WCAG 1.4.11, since the shelf's own tab stop reaches every card
these buttons can.

These are the ratios of the defaults the kit ships. `--blocks-ink`, the planes
and `--blocks-rule` all bridge shadcn variables, so a page that defines
`--foreground`, `--background`, `--muted` or `--border` paints its own palette
and owns the ratios that result.

## Accessibility

### Semantics

- **The viewport is the tab stop**, not the cards. Most cards on a real shelf
  are not links — `<ProductCard>` renders an unlinkable product with no anchor
  rather than a dead one — so a shelf whose content could only be reached by
  dragging would be a WCAG 2.1.1 failure. Chrome and Firefox make an
  overflowing scroller focusable on their own; Safari does not, and any shelf
  gains a focusable child the day a URL is added, so the stop is declared.
- **The stop is conditional.** It is served, and removed when there is nothing
  to scroll — never while the shelf holds focus (the demotion is deferred to
  `blur`), because removing `tabindex` from the element a reader is standing
  on drops focus to `<body>` mid-read.
- **The region is named by the shelf's own heading**, by reference. One piece
  of document text is the heading a reader navigates by and the name the
  scroll region announces, so they cannot drift apart.
- **A heading, not a landmark.** The source wrapped each category in a
  `<section aria-labelledby>`, which on a page of seven shelves is seven
  regions in front of the article's own two. Heading navigation reaches the
  shelf just as directly. Wrap it in your own `<section>` if you want the
  landmark.
- **The step buttons are `aria-hidden` and `tabindex="-1"`.** `tabindex="-1"`
  beside `aria-hidden` is not belt and braces, it is the rule: `aria-hidden`
  must not contain anything tabbable. They are also really `disabled` at the
  ends, which is safe here precisely because they cannot hold focus — the kit
  uses `aria-disabled` wherever a control *can*. A sighted screen-reader user
  who clicks one gets a scroll with no announcement; that is the documented
  trade for keeping two redundant stops off every shelf.
- **No live region.** Scrolling a shelf changes nothing worth interrupting a
  reader to say, and a scroll gesture fires continuously.

### Keyboard

| key | what it does | who provides it |
|---|---|---|
| <kbd>Tab</kbd> | Moves to the shelf, then through the links of each card in turn | the platform |
| <kbd>←</kbd> <kbd>→</kbd> | Scroll the focused shelf | the platform (a focused scroll container) |
| <kbd>Home</kbd> / <kbd>End</kbd> | Jump to the shelf's inline start / end | the runtime |
| <kbd>PageUp</kbd> / <kbd>PageDown</kbd> | Scroll the page, as everywhere else | the platform |

Home and End are scoped to the shelf's own tab stop: pressed inside a card the
reader is on an ordinary link, and Home there still means the top of the page.
On a shelf with nowhere to go they are left alone entirely rather than
swallowed.

**The focus reveal.** On the inline axis Chromium reveals an element only when
it is *entirely* out of view and treats one with any sliver showing as already
visible — and a sliver is exactly what a fractional per-view puts at an edge.
Measured in the source at 400px: tabbing to the second card left `scrollLeft`
at 0 with 173px of a 262px card outside the scrollport and half its focus ring
cut off. The runtime scrolls the focused card clear of the fade by exactly one
`scroll-padding-inline`, read from the computed style so the reveal and the
fade stay on one number.

### Motion

**It never advances on its own.** No timer, no autoplay, in any configuration
— kit policy on DECISIONS-level footing (WCAG 2.2.2). **There is no wheel
listener** and there must never be one: a shelf that captures the wheel to
scroll itself sideways is a page the reader cannot scroll past.
`overscroll-behavior-inline: contain` keeps a sideways fling inside the shelf
instead of letting it become the browser's back gesture. Every programmatic
scroll picks `smooth` or `auto` from a **live** `matchMedia` read at the
moment of scrolling, never a cached boolean and never a CSS token.

### Right-to-left

The shelf is a native scroll container, and in a right-to-left one `scrollLeft`
runs from 0 at the inline start (the right-hand edge) down to `−room` at the
inline end. Every measurement here is taken in start-distance space
(`Math.abs(scrollLeft)`), so `data-overflow-start` / `data-overflow-end` mean
the same thing in both directions; the step arithmetic is derived from the
difference between two `offsetLeft`s, which is already signed by the writing
direction; and `Home`/`End` map to 0 and `−room`. The edge fades keep their
logical sides and flip their gradients under `:dir(rtl)`, and the caret glyphs
rotate so they point along the axis they move.

Measured in Chrome on a `dir="rtl"` fixture, 773 px of room: at `scrollLeft` 0
the shelf reported *start* absent and *end* present, at −386 both present, at
−773 *start* present and *end* absent; the step buttons asked for −903 px on
*next* and +903 px on *back*; `Home` asked for 0 and `End` for −773; and
focusing the last card requested exactly −773 — the end snap firing in the
negative direction, so the end fade is never left lit over a shelf with
nothing more to show.

### Screen-reader behavior

Landing on the shelf: its name (the heading's text), "group", and the
description — "Scrolls sideways. While it is focused, the arrow keys scroll
it. Home and End jump to its ends." Continuing into it: a list of *n* items,
each card in the order it appears in the document. On a shelf whose cards fit,
none of that is announced, because none of it is there.

The disclosure, when there is one, is read with the row rather than inside it:
one paragraph before the group or after it, depending on
`disclosurePlacement`, never repeated per card. It is outside the scroll
container deliberately — a sentence inside a horizontally scrolling region can
be scrolled out of sight.

### What the build guards enforce

Component path (`assertProductShelf`, plus two disclosure guards):

- `heading` **XOR** `label`, one required, blanks refused. Two names for one
  region can disagree.
- `headingLevel` is 2–6.
- `strings.scrollHint` and `strings.scrollKeys` are non-empty.
- `disclosure=""` is refused (`assertShelfDisclosure`). This is the only
  sentence any component in the kit prints, so a blank one leaves every paid
  link in the row disclosed by nothing. Its *shape* is not checked: the
  bare-label and letterless rules live on product-card's markdown path, so
  `disclosure="#ad"` builds — a gap, recorded rather than papered over.
- A member card carrying `disclosedBy="shelf"` inside a shelf that declares no
  `disclosure` is refused (`assertShelfCoverage`). The slot is rendered once
  before it is printed — which it has to be anyway, or every card would mint
  its ids twice — and scanned for `data-blocks-disclosed-by="shelf"`. It is
  the one half of that claim a build can see; a lone card claiming shelf
  coverage with no shelf at all is unverifiable from anywhere.

Markup path (`assertProductShelfMarkup(body, file, format)`), for hand-written
`.md`:

- The root is the `<blocks-product-shelf>` custom element, not a `<div>`.
- The viewport carries `data-blocks-scroller`.
- The viewport is `role="group"` **and** `tabindex="0"` in the served HTML.
- The viewport carries `aria-labelledby` and `aria-describedby`.
- The track carries `role="list"` and `data-blocks-shelf-track`.
- In `mdx`, hand-written shelf markup is refused in favour of the component.

### Support matrix

No cell leaves "not yet verified" without a named human test and a date
(AGENTS.md).

| AT + browser | result | date |
|---|---|---|
| NVDA + Firefox (Windows) | not yet verified | — |
| JAWS + Chrome (Windows) | not yet verified | — |
| VoiceOver + Safari (macOS) | not yet verified | — |
| TalkBack + Chrome (Android) | not yet verified | — |

## Anti-patterns

- **Do not disclose twice around one row.** Two sentences around one set of
  links leaves a reader unable to tell which covers which, and repeating one
  sentence per card is the noise that stops it being read at all — it also
  used to drop every disclosed card's picture three lines below its
  neighbours'. Cards cannot print a sentence any more, so the shape to avoid
  now is the shelf's `disclosure` plus a copy of the same words in every
  card's `reason`. Set `disclosedBy="shelf"` on the cards the row's sentence
  covers, and `disclosedBy="description"` only on a card the row's sentence
  does *not* cover — a gift among affiliate links.
- **Do not put non-`<li>` children in the track.** The track is a
  `<ul role="list">`, and a `<div>` or an `<article>` inside it is content
  that happens to be in a list rather than an item of it — the count a reader
  relies on to know how many products there are goes with it. `<ProductCard>`
  needs `as="li"` here. The shelf does not check it: the rendered slot it
  scans for the disclosure claim is a string of your markup, and a counting
  guard over that would have to decide what "a card" is before it could say
  whether one is an item — the trust a `<ul>` places in its `<li>`s.
- **Do not hide the scrollbar.** It is the only affordance that says how much
  more there is and how far in the reader already is, and it is a drag target.
- **Do not add a wheel listener**, in any variant, for any reason.
- **Do not add a timer, an autoplay option, or a "resume" control.** Those
  exist to mitigate a problem that only starting the timer creates.
- **Do not make the step buttons real tab stops** without also giving them
  accessible names and removing `aria-hidden` — half of that change is a
  keyboard trap for `aria-hidden` content.
- **Do not remove `tabindex="0"` from the served viewport** on the theory that
  the runtime will add it. It will not: the runtime only ever removes it, and
  a reader whose script never arrives has to get the stop from the document.
- **Do not set `--blocks-product-shelf-per-view` to a whole number.** The
  fractional value is what makes part of the next card visible, which is the
  one "there is more" signal that is true before any script runs and true in a
  screenshot.
- **Do not name the shelf with `aria-label` on the viewport.** The heading is
  already document text, it survives machine translation, and pointing at it
  means the two can never disagree.
- **Do not nest a shelf inside another scroll container on the same axis.**
  Two inline scrollers sharing one gesture is a fight the reader always loses.
