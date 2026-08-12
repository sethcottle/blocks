---
name: pull-quote
title: Pull quote
description: Someone else's words set apart — a <figure> wrapping a <blockquote> and a <figcaption> when there is an attribution, a bare <blockquote> when there is not, with <cite> reserved for the named work and never the person, and the attribution's punctuation as real document text. Zero JavaScript; build guards refuse a role with nobody attached, a citation link with no work, and a quotation that is not a real blockquote.
category: content
a11y_summary: The shape follows the semantics — no figure without a caption to put in it, no cite on a person's name, no generated content in the attribution — so a screen reader meets a quotation and, separately, one whole attribution phrase.
---

## Install

```bash
npx shadcn@latest add @blocks/pull-quote
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/pull-quote/` into your project
(conventionally `src/components/blocks/pull-quote/`) — `PullQuote.astro`,
`pull-quote.css`, and `guards.ts` travel together. The component paints
inside `@layer blocks.components` and consumes `--blocks-*` tokens, so
`@blocks-md/core`'s entry stylesheet must be imported once per site (usually
in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

There is no behavior import: the pull quote is static content and ships zero
JavaScript.

## Usage

Astro or MDX, attributed:

```astro
---
import PullQuote from '@/components/blocks/pull-quote/PullQuote.astro';
---

<PullQuote
  who="P4"
  role="Research participant"
  source="Round two interviews"
  sourceUrl="/research/round-two/"
>
  I stopped checking the dashboard because it never told me anything I
  couldn't already see out the window.
</PullQuote>
```

Unattributed — no `who`, no `source`, and therefore no wrapper and no
caption:

```astro
<PullQuote>
  Nobody reads the manual until the thing is already on fire.
</PullQuote>
```

Plain-markdown pipelines (no component layer) hand-write the identical
markup. These are the canonical copy blocks — copy them whole; the guard
below refuses a trimmed one.

Attributed:

```html
<figure class="blocks-pull-quote" data-blocks-part="pull-quote">
  <blockquote class="blocks-pull-quote__quote" data-blocks-part="pull-quote-quote" cite="/research/round-two/">
    <p>I stopped checking the dashboard because it never told me anything I couldn't already see out the window.</p>
  </blockquote>
  <figcaption class="blocks-pull-quote__attribution" data-blocks-part="pull-quote-attribution"><span class="blocks-pull-quote__who" data-blocks-part="pull-quote-who">P4</span><span class="blocks-pull-quote__role" data-blocks-part="pull-quote-role">, Research participant</span>, <cite class="blocks-pull-quote__source" data-blocks-part="pull-quote-source"><a class="blocks-pull-quote__link" data-blocks-part="pull-quote-link" href="/research/round-two/">Round two interviews</a></cite></figcaption>
</figure>
```

Unattributed:

```html
<blockquote class="blocks-pull-quote" data-blocks-part="pull-quote">
  <p>Nobody reads the manual until the thing is already on fire.</p>
</blockquote>
```

Wire the hand-written path into your build so a quotation that is not a real
`<blockquote>` refuses to build (see Accessibility → build guards):

```ts
import { assertPullQuoteMarkup } from '@/components/blocks/pull-quote/guards';

// wherever you load content, e.g. per collection entry:
assertPullQuoteMarkup(entry.body, `src/content/posts/${entry.id}.md`);

// component-capable content (.mdx) runs the same guard with format "mdx",
// which refuses hand-written pull-quote markup outright — there the
// component is available, and only the component runs the attribution
// refusals:
assertPullQuoteMarkup(entry.body, `src/content/posts/${entry.id}.mdx`, 'mdx');
```

## Props

| Name        | Type     | Default | Description                                                                                                                                                                             |
| ----------- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `who`       | `string` | —       | Who said it: a person, a role, or a team. Plain text in a `<span>`, deliberately **not** a `<cite>`. Passing an empty string is a build error.                                             |
| `role`      | `string` | —       | The context that makes the name worth reading: "Research participant, P4", "Airport operations lead". **Requires `who`** — a role with nobody attached to it is not an attribution, and is a build error. |
| `source`    | `string` | —       | The named work the quotation came from: an interview round, a report, a recorded session. This is the part that is a `<cite>`.                                                             |
| `sourceUrl` | `string` | —       | Where the source can be read. Lands on `<blockquote cite>` (the machine-readable half) and links the source text (the half a reader can use). **Requires `source`** — a bare URL is not a citation, and is a build error. |
| `class`     | `string` | —       | Extra classes on the root, appended after the component's own.                                                                                                                            |

The quotation itself is the default slot. Passing any of `who` or `source`
switches the component into the `<figure>` shape; passing neither leaves it a
bare `<blockquote>`.

**There is no `strings` object, and that is a property rather than an
omission** (conventions §6): every word this component renders is your own —
the quotation, the name, the role, the work. The only text it writes itself
is punctuation, and that punctuation is real document text in the markup
rather than generated content, for the reason below.

## Anatomy

Attributed (`who` and/or `source`):

```text
figure.blocks-pull-quote                    data-blocks-part="pull-quote"
├── blockquote.blocks-pull-quote__quote     data-blocks-part="pull-quote-quote"      cite={sourceUrl}
│   └── (your quotation)
└── figcaption.blocks-pull-quote__attribution  data-blocks-part="pull-quote-attribution"
    ├── span.blocks-pull-quote__who         data-blocks-part="pull-quote-who"        (the person)
    ├── span.blocks-pull-quote__role        data-blocks-part="pull-quote-role"       (", " + the role — real text)
    ├── ", "                                (real comma, written by the block)
    └── cite.blocks-pull-quote__source      data-blocks-part="pull-quote-source"     (the WORK, never the person)
        └── a.blocks-pull-quote__link       data-blocks-part="pull-quote-link"       (only when sourceUrl is set)
```

Unattributed:

```text
blockquote.blocks-pull-quote                data-blocks-part="pull-quote"
└── (your quotation)
```

In the bare form the root **is** the quotation. The stylesheet puts the
quotation's face and size on `.blocks-pull-quote` — the root of *both* shapes
— rather than on the quote element, so the attributed `<figure>` and the bare
`<blockquote>` take them from one declaration, the two shapes read
identically, and only the semantics differ. That placement is also what keeps
the measure honest: `max-inline-size: var(--blocks-measure, 65ch)` sits on the
same root, and `ch` resolves against the font of the element the cap is set
on. Left in the consumer's body face, the attributed shape would wrap at a
different line length than the bare one while this doc promised they were
indistinguishable — measured in Chrome, 696.021px against 797.900px in one
document. Set once, both roots compute the same 797.900px cap.

## Theming

Component-local tokens (the per-instance API):

| Token                                | Default            | Description                                                                                                                    |
| ------------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `--blocks-pull-quote-margin-block`   | `--blocks-space-8` | Block margins on the root. Collapsing margins mean a larger consumer flow gap still wins; a consumer that owns spacing sets this to 0. |
| `--blocks-pull-quote-edge`           | `--blocks-accent`  | Colour of the rule down the leading edge. Decorative — the `<blockquote>` carries the meaning — so it owes no contrast ratio.     |
| `--blocks-pull-quote-edge-width`     | `2px`              | Thickness of that rule. Set to `0` for a pull quote with no edge at all.                                                          |

Every element carries a `data-blocks-part` hook (`pull-quote`,
`pull-quote-quote`, `pull-quote-attribution`, `pull-quote-who`,
`pull-quote-role`, `pull-quote-source`, `pull-quote-link`). Example — a pull
quote centred with no edge, for a title page:

```css
.title-page [data-blocks-part='pull-quote'] {
  --blocks-pull-quote-edge-width: 0;
  padding-inline-start: 0;
  text-align: center;
}
```

**If your prose stylesheet styles bare `blockquote` outside a cascade layer,
it will restyle the pull quote too.** That is the kit's contract working
(unlayered consumer CSS beats every kit layer, deterministically —
DECISIONS #3), and it replaces the source's `.prose .pullquote` specificity
dance. Two ways to opt the component out:

```css
/* Either exclude it from the prose rule… */
.prose blockquote:not(.blocks-pull-quote) { font-style: italic; }

/* …or put your prose styles in a layer declared before blocks'. */
@layer prose, blocks.tokens, blocks.base, blocks.components;
```

## Accessibility

**Semantics — the shape follows the meaning.** With an attribution the
component renders a `<figure>` wrapping a `<blockquote>` and a
`<figcaption>`; without one it renders a bare `<blockquote>`. A `<figure>`
whose `<figcaption>` would be empty is a container announced to a screen
reader as a figure with nothing in it to describe, so the wrapper appears
only when there is something to put in it (the same rule the gallery applies
to unnamed groups).

**The attribution sits outside the quotation.** What the person said is the
quoted material; who said it is not part of what they said. Putting the name
inside the `<blockquote>` means a reader who copies the quotation copies a
name into the middle of it — and HTML says so directly: attribution belongs
outside the blockquote, in a `<figcaption>` when the pair is wrapped in a
`<figure>`.

**`<cite>` is on the work, never on the person.** This is the one place the
component deliberately departs from the near-universal pattern. `<cite>` is
the title of a work, and the HTML specification states the exception
outright: a person's name is not the title of a work and the element must not
be used to mark up people's names. Nearly every blockquote example on the web
does it anyway, and the cost is that the one element which could tell an
assistive technology "this is the study, the talk, the report it came from"
means nothing in particular. So the person is a `<span>`, the work is a
`<cite>`, and a quotation with no named work simply has no `<cite>` — the
honest state of it.

**Punctuation is real text, not `::before`.** The comma between the name and
the role, and the comma before the work, are text nodes in the document.
Generated content is announced by some screen readers and silently dropped by
others, so an attribution built from `::before` reads differently depending
on the reader's software. Here the parts are inline spans of one
`<figcaption>`, so the name, the role, and the work arrive as a single
attribution phrase rather than as three fragments to reassemble.

**`sourceUrl` serves both halves.** It lands on `<blockquote cite>`, which is
machine-readable and not surfaced to readers by any current browser, *and* on
a real link around the source text, which is the half a reader can actually
use. That is why the attribute is never set without the link.

**Colour is never the only channel.** The citation link is underlined at rest
— unlike the breadcrumb's and the page nav's, this one *is* a link inside a
block of text, exactly the case WCAG 1.4.1 is about — and hover/focus thicken
the underline as well as lifting the ink. The edge rule down the leading side
is decoration only: remove it and the `<blockquote>` still says what this is.

**Keyboard.**

| Key                | Result                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| <kbd>Tab</kbd>     | Reaches the citation link when `sourceUrl` is set, and any links inside the quotation itself. The component adds no other stop. |
| <kbd>Enter</kbd>   | Follows the focused link. Native links throughout; nothing intercepts, traps, or reorders focus.                               |

**Screen reader behaviour.** With an attribution: a figure containing a block
quotation, then its caption read as one phrase — "P4, Research participant,
Round two interviews" — with the work announced as a citation and, when
linked, as a link. Without an attribution: a block quotation and nothing
else. Nothing is hidden from assistive technology and nothing is duplicated
for it.

**What the build guards enforce.** `assertPullQuote(who, role, source,
sourceUrl)` runs in the component's frontmatter and throws at build time —
naming the offending block by its subject and printing the fix — when: any
supplied prop is an empty string (an empty attribution part renders a caption
with nothing in it, which is precisely the empty-figure failure the shape
exists to avoid), `role` is given with no `who` (a role with nobody attached
reads as an attribution while naming no one — move it to `source` if it names
a work), or `sourceUrl` is given with no `source` (a bare URL is not a
citation; there is nothing for the link to sit on, and `blockquote[cite]`
would point at a work the reader is never told the name of).

For hand-written markup, `assertPullQuoteMarkup(body, file, format?)` in its
default `"md"` form refuses: a `blocks-pull-quote` root that is not a
`<figure>` or a `<blockquote>` (a styled `<div>` is a quotation only to a
reader who can see it), a `<figure>` form with no real `<blockquote>` inside
it, a `<figure>` form with no attribution `<figcaption>`, and an attribution
with no `<figure>` to caption. That last one is checked **whether or not the
body contains a figure form at all** — an author who copies the attributed
block and deletes the wrapper is left with a `<figcaption>` loose in the flow
beside a bare `<blockquote>`, related to the quotation by nothing, and that is
the body the rule exists for. Class attributes are matched as exact tokens,
so a consumer's own `blocks-pull-quote-note` never counts. With
`format: "mdx"` it instead refuses hand-written pull-quote markup entirely
and points at `<PullQuote>`: MDX passes literal HTML straight through, so
only the component runs the attribution refusals. Every message names the
file and the line and prints the fix. Fenced and inline code are stripped
first, so documenting these copy blocks in a post does not trip the rules.

**Support matrix.**

| AT / Browser          | Status           |
| --------------------- | ---------------- |
| NVDA / Firefox        | not yet verified |
| JAWS / Chrome         | not yet verified |
| VoiceOver / Safari    | not yet verified |
| TalkBack / Chrome     | not yet verified |

## Anti-patterns

- **Do not put the person's name in a `<cite>`.** It is the single most
  common mistake in blockquote markup and the specification forbids it by
  name. The cost is not cosmetic: it spends the one element that could
  identify the *work* on something that is not one, so nothing in the
  document distinguishes "P4" from "Round two interviews".
- **Do not put the attribution inside the `<blockquote>`.** It makes the name
  part of the quoted material — copied with it, read as part of it, and
  attributed to the speaker as though they said their own job title out loud.
- **Do not render an empty `<figcaption>`** to keep the markup "consistent"
  between attributed and unattributed quotes. A figure announced as having
  something to describe, describing nothing, is worse than no figure. The
  component switches shape for exactly this reason; the markdown guard
  refuses the hand-written version of it.
- **Do not build the attribution's separators with `::before` content.** Some
  screen readers announce generated content and others drop it, so the phrase
  a reader hears would depend on their software. The commas are text.
- **Do not use a `<div>` with a left border as a pull quote.** It looks
  identical and says nothing: no quotation semantics, no relationship between
  the words and the attribution, nothing for a reader who cannot see the
  rule. This is a build error on the markdown path.
- **Do not set `cite` on the blockquote without linking the source.** No
  browser surfaces the attribute to readers, so a `cite` with no visible link
  is metadata nobody receives. Pass `sourceUrl` and let the component do
  both.
- **Do not repeat a quotation that already appears in the body text.** A pull
  quote is a voice interrupting the argument, not a decorative echo of the
  paragraph above it — duplicated, a screen-reader user simply hears the same
  sentence twice with no indication of why.
