# @blocks-md/core

The foundation every blocks component builds on: the design-token layer, a
minimal base layer, and framework-neutral behavior modules. Accessibility
fixes land here so they reach every consumer as a versioned npm update —
skins (Astro, React, Svelte) are thin wrappers that render served HTML and
import from this package.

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
Colors are defined once with `light-dark()`; the kit default is
`color-scheme: light dark` (respect the OS). Pin a theme by setting
`color-scheme` on any ancestor — this is the entire theming API, and it
works identically for a `data-theme` attribute, Tailwind's `.dark`, or a
user toggle:

```css
[data-theme='dark'] { color-scheme: dark; }
```

Every color pair in `tokens.css` carries a measured WCAG contrast ratio for
both themes. If you override a color token, re-measure — the comment format
in that file shows what to record, including the two-gamut-mapping rule for
oklch-derived values.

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
only — no hex, no raw durations, no font stacks (see `docs/conventions.md`,
the normative contract).
