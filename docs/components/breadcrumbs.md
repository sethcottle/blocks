---
name: breadcrumbs
title: Breadcrumbs
description: Static breadcrumb trail — a nav landmark named by visually hidden document text, wrapping an ordered list of ancestor links and the current page as unlinked text with aria-current="page". Separators are real aria-hidden elements, never generated content; hover and focus add an underline, so the cue is never colour alone. Zero JavaScript.
category: navigation
a11y_summary: The APG breadcrumb pattern with the kit's naming rule — landmark named by real document text, list semantics preserved, current page announced by aria-current rather than by shade — plus a shape-based hover cue and build guards that refuse a crumb with no text or no destination.
---

## Install

```bash
npx shadcn@latest add @blocks/breadcrumbs
```

**The `@blocks` namespace is not hosted yet**, so this command cannot
resolve today: shadcn looks `@blocks` up in your project's `components.json`,
and there is nothing served for it to point at. Use the manual path below —
the one-time `components.json` setup, and where the registry stands, are in
[@blocks-md/core → Installing components from the registry](../packages/core.md#installing-components-from-the-registry).

Manual: copy `registry/src/astro/breadcrumbs/` into your project
(conventionally `src/components/blocks/breadcrumbs/`) — `Breadcrumbs.astro`,
`breadcrumbs.css`, and `guards.ts` travel together. The component paints
inside `@layer blocks.components` and consumes `--blocks-*` tokens, so
`@blocks-md/core`'s entry stylesheet must be imported once per site (usually
in the root layout):

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

There is no behavior import: the breadcrumb is static content and ships zero
JavaScript.

## Usage

Astro (or MDX with the component available):

```astro
---
import Breadcrumbs from '@/components/blocks/breadcrumbs/Breadcrumbs.astro';
---

<Breadcrumbs
  trail={[
    { label: 'Index', href: '/' },
    { label: 'Projects', href: '/projects/' },
  ]}
  current="Hangar"
/>
```

Two levels is the usual maximum before a trail stops being a summary of where
you are and becomes a second navigation. Render no breadcrumb at all on
top-level pages: an empty `trail` is a build error, because a landmark
containing only the page the reader is already on costs a screen-reader user
a stop and returns nothing.

Translated sites override the two strings the component writes itself:

```astro
<Breadcrumbs
  trail={[{ label: 'Accueil', href: '/fr/' }]}
  current="Hangar"
  strings={{ label: "Fil d'Ariane", separator: '›' }}
/>
```

## Props

| Name      | Type                          | Default      | Description                                                                                                                                                        |
| --------- | ----------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `trail`   | `Crumb[]`                     | — (required) | The ancestors, outermost first. `Crumb` is `{ label: string; href: string }`. An empty array, an empty `label`, or an empty `href` is a build error.                  |
| `current` | `string`                      | — (required) | The page you are on. Rendered as text with `aria-current="page"`, never as a link. Empty is a build error.                                                            |
| `strings` | `Partial<BreadcrumbsStrings>` | see below    | Overrides for the two strings the component writes itself. Merged over the English defaults; an explicit `undefined` never clobbers a default, and a blank one fails the build. |
| `class`   | `string`                      | —            | Extra classes on the root, appended after the component's own.                                                                                                       |

### Strings

The full surface — every human-readable string this component invents. Crumb
labels and the current page are your own content and are not part of it.

| Key         | Default        | Description                                                                                                                     |
| ----------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `label`     | `"Breadcrumb"` | The landmark's accessible name, rendered as visually hidden document text. This is how a screen-reader user picks the trail out of the landmark list. |
| `separator` | `"/"`          | The mark between crumbs. A real element, `aria-hidden`, so it is seen and never spoken.                                           |

## Anatomy

```text
nav.blocks-breadcrumbs                    data-blocks-part="breadcrumbs"       aria-labelledby → the span below
├── span.blocks-visually-hidden           (the landmark's name, as document text)
└── ol.blocks-breadcrumbs__list[role=list] data-blocks-part="breadcrumbs-list"
    ├── li.blocks-breadcrumbs__item       data-blocks-part="breadcrumbs-item"      (one per ancestor)
    │   ├── a.blocks-breadcrumbs__link    data-blocks-part="breadcrumbs-link"
    │   └── span.blocks-breadcrumbs__separator data-blocks-part="breadcrumbs-separator"  aria-hidden="true"
    └── li.blocks-breadcrumbs__item       data-blocks-part="breadcrumbs-item"
        └── span.blocks-breadcrumbs__current data-blocks-part="breadcrumbs-current"     aria-current="page"
```

`role="list"` on the `<ol>` is not redundant: the stylesheet removes the
markers, and `list-style: none` on a bare list strips list semantics in
Safari/VoiceOver — so the count a breadcrumb depends on ("list of 3 items")
would quietly disappear. The separator lives *inside* the `<li>` it follows,
so the pair stays together when the trail wraps onto a second line.

## Theming

Component-local tokens (the per-instance API):

| Token                                     | Default             | Description                                                                                                             |
| ----------------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `--blocks-breadcrumbs-margin-block-end`   | `--blocks-space-10` | Space between the trail and whatever follows it. Collapsing margins mean a larger consumer flow gap still wins.            |
| `--blocks-breadcrumbs-gap`                | `--blocks-space-2`  | Space between a crumb and its separator, and between wrapped rows. Do not shrink it below the row spacing the target-size arithmetic in `breadcrumbs.css` assumes. |

Every element carries a `data-blocks-part` hook (`breadcrumbs`,
`breadcrumbs-list`, `breadcrumbs-item`, `breadcrumbs-link`,
`breadcrumbs-separator`, `breadcrumbs-current`). Example — a trail that runs
at reading size rather than as a tracked micro label:

```css
[data-blocks-part='breadcrumbs-list'] {
  font-size: var(--blocks-fs-small);
  letter-spacing: var(--blocks-tracking-normal);
}
```

Crumbs are set in the case you wrote them in. The trail was uppercased by CSS
until the accessibility-tree audit read "Instrument landing systems" back as
"INSTRUMENT LANDING SYSTEMS": a crumb's link text is its accessible name, and
`text-transform` changes the text Chrome computes that name from. Casing is
`--blocks-label-transform` (default `none`) across the kit — set it, and every
link in the trail is renamed, which is a decision worth making deliberately.

The type and colour ramps are the kit's: crumbs ask for `--blocks-ink-dim`
and lift to `--blocks-ink` on hover/focus, the current page sits at
`--blocks-ink` in `--blocks-weight-semibold`, and the separator is
`--blocks-rule-strong`. Retheme through those tokens where you can.

## Accessibility

**Semantics.** The APG breadcrumb pattern, ported intact: a `<nav>` landmark
(named, so it is distinguishable from the site nav and any page nav in the
landmark list) wrapping an `<ol>` — the levels are ordered, so the list
element says so — with each ancestor as a real link and the current page as
an unlinked `<span aria-current="page">`. A self-link is a control that
promises to take you somewhere and takes you nowhere; `aria-current` is the
half a screen reader hears, and last-position-in-the-trail is the half a
sighted reader sees.

The landmark's name is **visually hidden document text referenced by
`aria-labelledby`**, not an `aria-label` (conventions §5): document text
survives machine translation, where an `aria-label` is invisible to it. The
separators are **real elements marked `aria-hidden`**, not `::before`
content — generated content is announced by some screen readers and dropped
by others, and "Index slash Projects slash Hangar" is not an improvement on
"Index, Projects, Hangar".

**Colour is never the only channel.** The hover and focus cue is an
underline appearing — a change of shape — with the ink lift riding along as
the second channel (the source changed ink alone, which is the one gap the
audit found here). The current page is distinguished three ways: last
position with no mark after it, full ink at semibold weight, and
`aria-current="page"`. The rest state of the links carries no underline,
which is the narrow navigation exemption WCAG 1.4.1 allows — these are not
links inside a block of text, they sit inside a named landmark and each is
announced as a link.

Both of those ink lifts are the same step, `--blocks-ink-dim` to
`--blocks-ink`, and on the kit's default neutral palette it measures 2.34:1
in light and 1.78:1 in dark between the two colours. Light reads as two
tiers on sight; dark is close enough that a reader could miss it on its own.
That is the whole argument for the shape channels being first here: the
underline for hover, the weight and the last position for the current page.
Neither state was strengthened for the re-theme, because neither was ever
resting on the ink.

**Target size** (computed in `breadcrumbs.css`, not assumed — both axes, and
they are met by two different halves of WCAG 2.5.8):

- *Block axis, outright.* At the default root size a crumb's line box is
  16.5px (`--blocks-fs-micro` 11px × `--blocks-lh-normal` 1.5) and the link
  takes 4px of block padding on each side, for a 24.5px target. The link is
  blockified (a flex item), so that padding is real layout height and the 8px
  row gap leaves two wrapped rows' targets a clear 8px apart.
- *Inline axis, by the spacing exception.* Crumb width is label width, so a
  short section name is an undersized target: measured at the defaults,
  "Index" is 38.21px and "Projects" 64.88px, but "Q&A" is 26.79px and "UX"
  17.63px. The exception is computed rather than assumed. Adjacent crumb
  boxes are separated by gap (8px) + separator (4.35px) + gap (8px) =
  20.35px, so a 24px circle centred on a crumb (12px radius) cannot reach the
  neighbouring target's box, and two adjacent centres are `wA/2 + 20.35 +
  wB/2` apart — 37.98px for two two-letter crumbs. It would take a pair of
  labels totalling under 7.3px, narrower than one character at this size, to
  bring that under 24px. Wrapped rows clear it in the block axis the same way
  (32.5px centre to centre).

The current page is a `<span>`, not a target, and the separators are
aria-hidden furniture. The arithmetic does depend on
`--blocks-breadcrumbs-gap`: shrinking it eats the 20.35px directly. The AAA
44×44 of 2.5.5 is not claimed: these are text links in a line of text, which
that criterion exempts.

**Keyboard.**

| Key                | Result                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------ |
| <kbd>Tab</kbd>     | Moves through the ancestor links in trail order. The current page is not a link and is correctly not a tab stop. |
| <kbd>Enter</kbd>   | Follows the focused crumb. Everything here is a native link; nothing intercepts, traps, or reorders focus.  |

**Screen reader behaviour.** Announced as a navigation landmark named
"Breadcrumb" (or your override), containing a list of *n* items read in
document order: each ancestor as a link, the last item as the current page.
The separators are silent. Nothing is duplicated for assistive technology and
nothing is hidden from it.

**What the build guards enforce.** `assertBreadcrumbs(trail, current,
strings)` runs in the component's frontmatter and throws at build time — with
a message that names the offending crumb by position and prints the fix —
when: `trail` is empty (a landmark holding only the page you are on), a
crumb's `label` is empty (the link text *is* the accessible name — WCAG
2.4.4, 4.1.2 — so an empty crumb is a link announced as its URL and a target
with nothing to click), a crumb's `href` is empty (an `<a>` with no `href` is
not focusable, not keyboard-operable, and not exposed as a link at all),
`current` is empty (a trail ending in an announced-but-nameless item), or
either string is blanked by an override (an unnamed landmark; a trail with no
visible divider). The source component guarded none of these.

**Support matrix.**

| AT / Browser          | Status           |
| --------------------- | ---------------- |
| NVDA / Firefox        | not yet verified |
| JAWS / Chrome         | not yet verified |
| VoiceOver / Safari    | not yet verified |
| TalkBack / Chrome     | not yet verified |

## Anti-patterns

- **Do not link the current page to itself.** It is a control that promises
  navigation and delivers none, it adds a tab stop that goes nowhere, and it
  costs the trail the one element that says "you are here". The component
  renders the current page as a `<span>`; there is no prop to change that.
- **Do not draw the separators with `::before`.** Generated content is
  announced by some screen readers and silently dropped by others, so the
  trail a reader hears would depend on their software rather than on what was
  written. The mark is a real element with `aria-hidden="true"`; change it
  through `strings.separator`, never through CSS content.
- **Do not remove the hover/focus underline** to "clean up" the trail. It is
  the component's only non-colour interaction cue; without it, hover is a
  shift between two greys on the same plane, which is the audit finding this
  extraction exists to fix.
- **Do not let a blanket unlayered link policy underline the trail.** A
  site-wide `a { text-decoration: underline }` written *outside* a cascade
  layer beats everything the kit ships (that is the contract — DECISIONS #3),
  so the crumbs carry an underline at rest *and* the shorthand's thickness
  reset outranks the hover rule's longhand: measured in Chrome, line and
  thickness are then identical in both states, and hover collapses to colour
  alone — the same failure as removing the underline, arrived at from the
  other side. Either exclude the trail (`a:not(.blocks-breadcrumbs__link) {
  text-decoration: underline }`) or put the policy in a layer of your own:

  ```css
  @layer site, blocks.tokens, blocks.base, blocks.components;

  @layer site {
    a {
      text-decoration: underline;
    }
  }
  ```
- **Do not use `aria-label="Breadcrumb"` in place of the hidden span** when
  hand-writing this markup. The span is document text: it is translated by
  the browser's own translation feature, it can be found by find-in-page in
  the DOM inspector, and it composes into the accessible name the same way.
  An `aria-label` is a string only assistive technology can see.
- **Do not drop `role="list"` while keeping `list-style: none`.** Safari and
  VoiceOver stop announcing list semantics, and the item count — part of what
  makes a trail legible without sight — disappears with them.
- **Do not use a breadcrumb as a page's only navigation.** It says where you
  are, not what else exists. A trail with one link is usually a sign that the
  page needs a `<nav>` of siblings (see `@blocks/page-nav`) rather than a
  deeper trail.
