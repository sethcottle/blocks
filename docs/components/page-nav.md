---
name: page-nav
title: Page nav
description: Static previous/next pair within a set — a named nav landmark holding one or two links whose accessible name is the direction word plus the destination's title ("Previous, LittleLink"), with no arrow glyphs, absent entirely when there is nowhere to go, and a lone link left-aligned so position stays truthful. Zero JavaScript.
category: navigation
a11y_summary: The direction is real text inside the link rather than a glyph, so the accessible name is complete and translatable; the landmark is named by document text and never renders hollow; hover and focus add an underline rather than only a colour.
---

## Install

```bash
npx shadcn@latest add @blocks/page-nav
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/page-nav/` into your project (conventionally
`src/components/blocks/page-nav/`) — `PageNav.astro`, `page-nav.css`, and
`guards.ts` travel together. The component paints inside
`@layer blocks.components` and consumes `--blocks-*` tokens, so
`@blocks-md/core`'s entry stylesheet must be imported once per site (usually
in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

There is no behavior import: the pair is static content and ships zero
JavaScript.

## Usage

Astro (or MDX with the component available):

```astro
---
import PageNav from '@/components/blocks/page-nav/PageNav.astro';
---

<PageNav
  label="Case studies"
  previous={{ href: '/work/littlelink/', title: 'LittleLink' }}
  next={{ href: '/work/hangar/', title: 'Hangar' }}
/>
```

At the ends of a set, pass `null` (or omit the prop) for the side that does
not exist — the lone link stays left-aligned:

```astro
<PageNav label="Case studies" next={{ href: '/work/hangar/', title: 'Hangar' }} />
```

When both sides are empty the component renders **nothing at all**, so it is
safe to place unconditionally in a layout:

```astro
<PageNav label="Posts" previous={entry.previous} next={entry.next} />
```

Translated sites override the direction words:

```astro
<PageNav
  label="Études de cas"
  previous={{ href: '/fr/travail/littlelink/', title: 'LittleLink' }}
  strings={{ previous: 'Précédent', next: 'Suivant' }}
/>
```

## Props

| Name       | Type                       | Default      | Description                                                                                                                                          |
| ---------- | -------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `previous` | `PageNavTarget \| null`    | `undefined`  | Where the reader came from. `PageNavTarget` is `{ href: string; title: string }`. `null`/omitted means "nothing this way" — legal, and half of the absent-when-empty rule. An empty `href` or `title` on a target that *does* exist is a build error. |
| `next`     | `PageNavTarget \| null`    | `undefined`  | Where the reader goes on. Same shape and same rules.                                                                                                  |
| `label`    | `string`                   | — (required) | The landmark's accessible name: which set these are the ends of ("Case studies", "Posts"). Rendered as visually hidden document text. Empty is a build error whenever the landmark renders. |
| `strings`  | `Partial<PageNavStrings>`  | see below    | Overrides for the two direction words. Merged over the English defaults; an explicit `undefined` never clobbers a default, and a blank one fails the build. |
| `class`    | `string`                   | —            | Extra classes on the root, appended after the component's own.                                                                                        |

### Strings

The full surface — every human-readable string this component invents.
Destination titles and the landmark's name are your own content and are not
part of it.

| Key        | Default      | Description                                                                                    |
| ---------- | ------------ | ------------------------------------------------------------------------------------------------ |
| `previous` | `"Previous"` | The word above the previous target's title. **Visible** text inside the link, not hidden text.  |
| `next`     | `"Next"`     | The word above the next target's title. **Visible** text inside the link, not hidden text.      |

## Anatomy

```text
nav.blocks-page-nav                          data-blocks-part="page-nav"   aria-labelledby → the span below
├── span.blocks-visually-hidden              (the landmark's name, as document text)
├── a.blocks-page-nav__link                  data-blocks-part="page-nav-link"  data-blocks-direction="previous"
│   ├── span.blocks-page-nav__direction      data-blocks-part="page-nav-direction"   ("Previous")
│   └── span.blocks-page-nav__title          data-blocks-part="page-nav-title"       (the destination)
└── a.blocks-page-nav__link.blocks-page-nav__link--next   data-blocks-part="page-nav-link"  data-blocks-direction="next"
    ├── span.blocks-page-nav__direction      data-blocks-part="page-nav-direction"   ("Next")
    └── span.blocks-page-nav__title          data-blocks-part="page-nav-title"
```

Both spans are *inside* the `<a>`, so the accessible name is computed from
the link's own content — "Previous, LittleLink" — with nothing hidden and
nothing duplicated for assistive technology. The whole `<nav>` is absent from
the document when neither target exists.

## Theming

Component-local tokens (the per-instance API):

| Token                                    | Default             | Description                                                                                                                         |
| ---------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `--blocks-page-nav-margin-block-start`   | `--blocks-space-16` | Space above the pair. Collapsing margins mean a larger consumer flow gap still wins.                                                   |
| `--blocks-page-nav-gap`                  | `--blocks-space-6`  | Gap between the two links.                                                                                                            |
| `--blocks-page-nav-min`                  | `12rem`             | Minimum track width. Below twice this (plus the gap) the pair stacks into one column — raise it for long titles. See the note below: move it far and restate the alignment rule with it. |
| `--blocks-page-nav-underline`            | `--blocks-accent`   | Colour of the hover/focus underline under the destination title. The underline itself is not optional; only its colour is a knob.      |

Every element carries a `data-blocks-part` hook (`page-nav`,
`page-nav-link`, `page-nav-direction`, `page-nav-title`), and each link also
carries `data-blocks-direction="previous" | "next"` for direction-specific
styling that does not depend on source order:

```css
[data-blocks-direction='next'] [data-blocks-part='page-nav-direction'] {
  color: var(--blocks-ink-2);
}
```

**The stacking point and the alignment point are one number, and the knobs
move only one of them.** The component declares itself a container
(`container: blocks-page-nav / inline-size`) and moves "Next" to the far end
of the row inside `@container blocks-page-nav (min-width: 25.5rem)` — which
is exactly `2 × --blocks-page-nav-min (12rem) + --blocks-page-nav-gap
(1.5rem)`, the width at which the grid yields a second track. At the shipped
defaults the two agree exactly, so there is no band where the pair sits side
by side with "Next" aligned to the start of its own column. A container query
cannot read a custom property, so if you move either knob far enough to
matter, restate the rule at your own arithmetic:

```css
/* e.g. --blocks-page-nav-min: 16rem → 2 × 16rem + 1.5rem = 33.5rem */
.blocks-page-nav {
  --blocks-page-nav-min: 16rem;
}

@container blocks-page-nav (max-width: 33.5rem) {
  .blocks-page-nav__link ~ .blocks-page-nav__link--next {
    justify-items: start;
    text-align: start;
  }
}
```

## Accessibility

**Semantics.** A `<nav>` landmark named by visually hidden document text
referenced with `aria-labelledby` — not an `aria-label` (conventions §5) —
holding one or two native links. The name is a required prop because only the
caller knows which set these are the ends of; "navigation" repeated three
times in a landmark list is the failure it prevents.

**The direction word is real text inside the link.** The accessible name is
"Previous, LittleLink", computed from content — *rendered* content, which is
why the word is no longer uppercased by CSS: `text-transform` runs before that
computation, so the name arrived as "PREVIOUS, LittleLink". Casing is
`--blocks-label-transform` (default `none`) if you want the old look and its
cost. No arrow glyphs appear anywhere: some screen readers announce "‹", some
say nothing, and none of them say "previous". Because it is text and not a
glyph, it is also
translatable — through `strings`, which is the one gap the audit found on the
source (the landmark label was configurable while the direction words were
baked-in English).

**Absent when empty.** With nothing on either side the component renders no
markup at all, rather than an empty landmark. For a screen-reader user that
is the difference between a landmark list of real destinations and one padded
with a stop that goes nowhere. This is deliberately *not* a build error — the
first and last page of every set would otherwise be unbuildable.

**A lone link stays left-aligned.** When both exist, next sits at the far end
of the row and the two positions agree with the two words. Alone, next stays
where everything else on the page starts: pushing a single link to the right
edge implies a companion to its left that does not exist, and position is one
of the cues this component asks readers to trust. Because that is a cue, the
question is asked of the element and not of the window: the alignment lives
in a container query on the component's own width, at the same width the
grid takes a second track (see Theming). A viewport query would answer it
wrong for a page nav in a narrow column on a wide screen — side by side, with
"Next" aligned to the start of its own column.

**Colour is never the only channel.** Hover and keyboard focus both add an
underline under the destination title — a change of shape — with the accent
supplying its colour rather than being the cue itself. The rest state carries
no underline, the narrow navigation exemption WCAG 1.4.1 allows.

On the kit's default neutral palette the underline paints in the title's own
ink: `--blocks-accent` against `--blocks-ink` measures 1.10:1 in light and
1.21:1 in dark. Nothing is lost, and this is the case that shows why the
component was built the way it was — the state change is `none → underline`,
a full change of shape, so it survives at any ratio including 1.00:1, and it
survives forced colours for the same reason. Setting `--primary` (or
`--blocks-page-nav-underline`) puts a hue back without touching the rule.

**Target size** (computed in `page-nav.css`, not assumed): direction line
16.5px + 4px row gap + title line 22.5px = 43px, plus 4px of block padding on
each side = 51px tall, by at least `--blocks-page-nav-min` (12rem = 192px)
wide. That clears both WCAG 2.5.8 (AA, 24×24) and 2.5.5 (AAA, 44×44), and the
24px grid gap keeps the two targets from touching.

**Keyboard.**

| Key                | Result                                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------------------------- |
| <kbd>Tab</kbd>     | Moves to previous, then next, in document order — which is also their visual order in both layouts.       |
| <kbd>Enter</kbd>   | Follows the focused link. Both are native links; nothing intercepts, traps, or reorders focus.            |

**Screen reader behaviour.** Announced as a navigation landmark named with
your `label`, containing one or two links whose names are the direction word
followed by the destination's title. Nothing is hidden from assistive
technology and nothing is duplicated for it — the visible text and the
accessible name are the same words.

**What the build guards enforce.** `assertPageNav(previous, next, label,
strings)` runs in the component's frontmatter and throws at build time — with
a message naming the offending direction and printing the fix — when: a
target that exists has an empty `title` (half the accessible name; without it
the link is announced as its own URL, WCAG 2.4.4), a target has an empty
`href` (an `<a>` with no `href` is not focusable, not keyboard-operable, and
not exposed as a link), `label` is empty while the landmark renders, or
either direction word is blanked by an override. Both targets being absent is
explicitly not an error. The source component guarded none of these.

**Support matrix.**

| AT / Browser          | Status           |
| --------------------- | ---------------- |
| NVDA / Firefox        | not yet verified |
| JAWS / Chrome         | not yet verified |
| VoiceOver / Safari    | not yet verified |
| TalkBack / Chrome     | not yet verified |

## Anti-patterns

- **Do not replace the direction word with an arrow.** "←" is announced as
  "left arrow", as "less than", or as nothing at all depending on the
  software, and it is the one part of the name that says which way the link
  goes. If you want a glyph, add it beside the word with `aria-hidden="true"`
  — never instead of it.
- **Do not render the landmark when both sides are empty.** An empty `<nav>`
  is a stop in the landmark list that leads nowhere. The component already
  refuses to; do not reintroduce it with a wrapper of your own that always
  renders.
- **Do not centre or right-align a lone link.** Position is a cue this
  component asks readers to trust: a single link at the right edge reads as
  the second of a pair whose first half failed to render.
- **Do not put the direction word in a visually hidden span** and show only
  the title. Sighted readers then lose the one word that says which way the
  link goes, which inverts the usual failure instead of fixing it — the point
  is that both channels carry the same text.
- **Do not use this for pagination through a list** ("Page 2 of 9"). This is
  previous/next between *content items* in a set. Numbered pagination needs a
  list of page links and a current-page state; a two-link landmark cannot say
  where in the sequence you are.
- **Do not omit `label` because "there is only one nav on the page".**
  Templates change, landmarks accumulate, and an unnamed one is
  indistinguishable in the landmark list from every other unnamed one. It is a
  build error for that reason.
