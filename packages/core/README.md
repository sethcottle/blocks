# @blocks-md/core

The foundation every blocks component builds on: the design-token layer, a
minimal base layer, and framework-neutral behavior modules. Accessibility
fixes land here so they reach every consumer as a versioned npm update —
a skin is a thin wrapper that renders served HTML and imports from this
package. The skins that ship today are Astro; React is a planned second
registry, not a second item name.

## Install

```bash
pnpm add @blocks-md/core
```

Component skins are installed separately, as source you own. The `@blocks`
registry namespace is not hosted yet, so today that means copying
`registry/src/astro/<name>/` out of the repository — the path, its status,
and what shipping the registry takes are in
[docs/packages/core.md](https://github.com/sethcottle/blocks/blob/main/docs/packages/core.md#installing-components-from-the-registry).

## What ships

```
src/styles/blocks.css    single import: layer order + tokens + base
src/styles/tokens.css    every --blocks-* token, @layer blocks.tokens
src/styles/base.css      focus ring, resets, utilities, @layer blocks.base
dist/behaviors/*.js      behaviors, compiled to ESM, with *.d.ts beside them
```

The stylesheets ship as authored — CSS needs no build step, and a token file
you can open in `node_modules` is worth keeping. The behaviors are written in
TypeScript under `src/` and compiled; `src/` ships alongside `dist/` so the
declaration and source maps resolve to real source in an editor.

## The layer and token model

`blocks.css` declares the cascade order once, first:

```css
@layer blocks.tokens, blocks.base, blocks.components;
```

Everything the kit ships lives inside those layers, and every selector in
the tokens/base layers is zero-specificity (`:where()`). Consequence: **any
unlayered rule you write beats the kit**, no specificity fights, ever.

Tokens are namespaced `--blocks-*` and declared on `:where(:root, .blocks)`.
Colors are declared once with `light-dark()`, and the kit's own theme switch
is `color-scheme`: the default is `color-scheme: light dark` (respect the
OS), and you pin a theme by setting it on any ancestor. No selector-level
theme plumbing exists in the kit, or may be added.

```css
[data-theme='dark'] { color-scheme: dark; }
```

The color defaults are shadcn/ui's, and every color with a counterpart there
is **bridged** to the consumer's own variable:

```css
--blocks-bg-ground: var(--background, light-dark(#ffffff, #0a0a0a));
```

A page that already defines the shadcn variables is painted with its own
palette; a page that does not gets the kit's measured default out of the
fallback. Opting one token out is a single declaration — redeclare the
`--blocks-*` token with a plain `light-dark()` and it stops being a lookup.

One color deliberately does not bridge: `--blocks-focus` leaves `--ring`
alone, because shadcn's light `--ring` measures 2.58:1 on their own
`--background` and a focus indicator owes 3:1 (WCAG 1.4.11). Opt in with
`--blocks-focus: var(--ring)` once you have measured your own.

**Tailwind v4 needs two more lines, and it needs them anyway.** Tailwind
toggles a `.dark` class, and a class cannot move `color-scheme` — so with
the bridge live, the bridged tokens follow the class while everything else
follows the OS: the unbridged `--blocks-*` tokens, and the UA's own form
controls, scrollbars and caret.

```css
:root { color-scheme: light }
.dark  { color-scheme: dark }
```

Skip them and a reader on a light OS who switches the site to dark gets
`--blocks-bg-ground` at `rgb(10, 10, 10)` and `--blocks-focus` at
`rgb(10, 10, 10)` — a focus ring at 1:1 on its own background, invisible.
That is measured in the built playground, not predicted.

Every color pair in `tokens.css` carries a measured WCAG contrast ratio for
both themes. A recorded ratio describes the **fallback**, which is the value
the kit ships and the only one it can measure: redefine `--foreground` and
you own the ratio that results. If you override a color token, re-measure —
the comment format in that file shows what to record, including the
two-gamut-mapping rule for oklch-derived values.

Motion collapses centrally: under `prefers-reduced-motion`, `tokens.css`
zeroes every `--blocks-dur-*`, turns every easing into `steps(1, end)`, and
sets `--blocks-motion-scale: 0`. Components compose motion from tokens and
never carry their own reduced-motion queries.

Fonts are two-tier: components use roles (`--blocks-font-text`), you supply
faces through hooks — the kit never names a webfont:

```css
:root { --blocks-font-text-face: 'Inter Variable'; }
```

## Consuming from a skin

```astro
---
import '@blocks-md/core/styles/blocks.css';
---
```

```ts
import { onPageLoad, prefersReducedMotion, windowRegistry } from '@blocks-md/core/behaviors/shared';
```

Component styles go in `@layer blocks.components { … }` and consume tokens
only — no hex, no raw durations, no font stacks (see
[docs/conventions.md](https://github.com/sethcottle/blocks/blob/main/docs/conventions.md),
the normative contract).
