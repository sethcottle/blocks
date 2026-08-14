# @blocks-md/specimens

Design-token specimens that cannot go stale. A colour ramp, a type scale, and
a spacing scale that render **from the same custom properties your components
paint with**, with every number — resolved value, WCAG contrast ratio, pixel
translation, grid step — derived at build time from the token file the browser
actually reads.

```
npm i -D @blocks-md/specimens
```

## The specimen principle

Documentation about a design system drifts because it is a *copy* of the
system. A screenshot of a palette starts going stale the moment it is taken; a
hand-typed contrast table is stale the first time a hex moves by one digit.

So nothing here is copied.

- **The swatch is filled with `var(--blocks-ink)`**, not with the value the
  parser read. If the parser were wrong, the printed hex would disagree with
  the rectangle beside it — the failure is *visible* rather than plausible.
- **The type sample is set at `font-size: var(--blocks-fs-prose)`.** A reader
  who raised their browser font size sees their own scale, and the label says
  its pixel figures are "at a 16px root" rather than pretending to be the
  truth.
- **The spacing bar's width IS the token**, and the printed value says the
  same thing in words, so the row is never size-only.
- **Every ratio is recomputed on every build** from the same file the site
  loads — including the dual-gamut worst case for any `oklch()` outside sRGB
  (see below).
- **Anything that cannot be derived is refused, not guessed.** An empty ramp,
  a blank sample, a colour whose contrast is unknowable (alpha, `color-mix()`,
  relative colour syntax), a token that changes between themes — all build
  errors, with the fix in the message.

## Use it

### Astro

```astro
---
import ColourRamp from "@blocks-md/specimens/astro/ColourRamp.astro";
import TypeScale from "@blocks-md/specimens/astro/TypeScale.astro";
import SpacingScale from "@blocks-md/specimens/astro/SpacingScale.astro";
---

<ColourRamp group="ink" on="bg-raised" use="text" caption="The text ramp." />
<ColourRamp group="rule" on="bg-ground" use="non-text" />
<TypeScale group="fs" face="font-text" lineHeight="lh-normal" />
<SpacingScale group="space" />
```

With no configuration the specimens read `@blocks-md/core`'s own `tokens.css`.
Point them at your own file with `css`, `tokensPath`, or a shared `source`.

**The recommended shape for a docs site** — one module, one file, and the
token file becomes a tracked dependency of every page that specimens it, so
editing a token re-renders the docs in dev:

```ts
// src/token-source.ts
import css from "@blocks-md/core/styles/tokens.css?raw";
import { getTokenSource } from "@blocks-md/specimens";

export const tokenSource = getTokenSource({ css, file: "src/styles/tokens.css" });
```

```astro
---
import { tokenSource } from "../token-source";
---
<ColourRamp source={tokenSource} group="ink" />
```

### Any other pipeline

The emitter is a plain function. Give it CSS, get HTML:

```ts
import { getTokenSource, renderSpecimen } from "@blocks-md/specimens";

const source = getTokenSource({ css, file: "tokens.css" });
const html = renderSpecimen({ kind: "colour", group: "ink", on: "bg-raised", use: "text" }, { source });
```

The Astro components call exactly this, so a hand-pasted block and a rendered
one are the same bytes — which is what makes the drift guard possible:

```ts
import { assertSpecimenMarkup } from "@blocks-md/specimens";

// In your build: refuse a pasted specimen whose numbers have moved.
assertSpecimenMarkup(markdown, "docs/tokens.md", { source });
```

### Styles

```ts
import "@blocks-md/specimens/styles/specimen.css";
```

The Astro components import it themselves. It lives in
`@layer blocks.components`, uses only `--blocks-*` tokens, and is decoupled
from any prose system — no `.prose` selector anywhere.

## The dual-gamut measurement

A colour outside sRGB has two true answers, and both ship in browsers today.
CSS Color 4 §13 gamut-maps by reducing chroma at constant lightness; engines
have shipped a plain per-channel clamp, which moves lightness and hue as well.
`oklch(0.72 0.3 293)` clamps to `#B466FF` — 5.37:1 on the kit's dark raised
plane — and maps to `#AB89FF` — 6.62:1. Same declaration, 1.3 contrast points
apart, decided by the engine your reader happens to be using.

So this package computes **both** and publishes the **lower**, flagged in the
row as "worst of two gamut results". That is the only number true for every
reader; a single measurement, from either method, is a claim about one engine
dressed up as a fact about the palette.

## Themes

By default a specimen carries **both themes** in the document and CSS shows
one, so a resolved value stays correct after the reader's theme changes.
`display: none` (not a visually-hidden class) takes the inactive half out of
the accessibility tree and out of find-in-page, so a screen reader hears one
value rather than two contradictory ones.

Two caveats, stated rather than papered over:

1. The mechanism is **CSS-dependent**. With stylesheets off, both values are
   announced back to back.
2. CSS has no selector for a computed `color-scheme`, so the *printed* half
   follows the OS preference — which is the kit default. A site that pins a
   theme against the OS marks the pinned scope with
   `data-blocks-specimen-theme="dark"`. The *swatches* always paint correctly
   either way, because `light-dark()` follows `color-scheme`.

Both dissolve with `themes={["dark"]}`, which states one theme
unconditionally and emits no theme-note markup at all.

## Configuring a token file that is not the kit's

```ts
getTokenSource({
  css,
  file: "src/styles/tokens.css",   // the path guard messages will name
  prefix: "--",                     // your namespace; "--blocks-" by default
  scopes: [                         // your theme cascade; the defaults cover
    { atRule: /prefers-reduced-motion/, scope: "ignore" },   // light-dark(),
    { selector: /\.theme-night/, scope: "dark" },            // [data-theme],
    { selector: /:root/, scope: "both" },                    // and
  ],                                                          // prefers-color-scheme
});
```

`light-dark()` pairs are resolved for you, at any nesting depth, after
`var()` substitution.

## What ships

The TypeScript is compiled; `src/` ships alongside `dist/` so the declaration
and source maps resolve to real source in an editor.

```
dist/index.js        the emitter, the parser, the colour math, the guards, the strings
dist/node.js         read a token file from disk (the only Node-touching module)
src/astro/*.astro    the three components
src/styles/specimen.css
```

Both `dist` entries carry a `.d.ts`. Behind `dist/index.js`: `colour.ts` (WCAG
luminance, oklch, CSS Color 4 §13 gamut mapping — zero dependencies),
`token-source.ts` (the custom-property scanner, `light-dark()` and theme
scopes), `render.ts` (the one place a specimen's HTML is written),
`guards.ts` (prop guards plus the drift guard) and `strings.ts`.

**The two halves resolve from different places, deliberately.** A `.astro`
file is source by nature — only Astro's compiler reads one — so the three
components and the stylesheet ship verbatim out of `src/` and are compiled by
whatever compiles them. `@blocks-md/specimens/node` cannot do that: it is a
Node-shaped API (`readFileSync`, `import.meta.resolve`) loaded by Node
itself, from an eleventy config or an `astro.config.mjs`, and Node refuses to
strip types from anything under `node_modules` — shipped as `.ts` it was
unloadable the moment the package was installed rather than symlinked. The
workspace never showed it, because in-workspace this package is a pnpm
symlink read through Vite.

## Licence

MIT.
