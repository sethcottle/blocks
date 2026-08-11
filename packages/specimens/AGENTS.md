# AGENTS.md — using @blocks-md/specimens in a consuming project

This file ships inside the npm package and is written for agents (and humans)
working in a project that **consumes** the specimens — a design-system docs
site that documents its own tokens. Contributing to the kit itself is governed
by the AGENTS.md at the root of https://github.com/sethcottle/blocks, not this
file.

## The one rule

**Never write a value this package could derive.** No hex, no rem, no ratio,
no "4px grid" sentence typed by hand. If you find yourself about to type a
number into a token page, that number should be coming out of the token file
instead — and if the package cannot derive it, the honest move is to say
nothing rather than to assert it.

This is not a style preference. The package exists because documentation that
copies a design system drifts from it, and every hand-typed number is the
drift arriving.

## Import paths

| Path | What it is |
| --- | --- |
| `@blocks-md/specimens` | The emitter, the parser, the colour math, the guards. Pure — no filesystem, runs anywhere. |
| `@blocks-md/specimens/node` | `tokenSourceFromFile`, `coreTokensPath`. The only module that touches `node:fs`. |
| `@blocks-md/specimens/styles/specimen.css` | The stylesheet. The Astro components import it themselves. |
| `@blocks-md/specimens/astro/ColourRamp.astro` | The colour ramp. |
| `@blocks-md/specimens/astro/TypeScale.astro` | The type scale. |
| `@blocks-md/specimens/astro/SpacingScale.astro` | The spacing scale. |

Named exports only; there is no default export anywhere in the package.

## Setting it up (do this once)

```ts
// src/token-source.ts
import css from "@blocks-md/core/styles/tokens.css?raw";
import { getTokenSource } from "@blocks-md/specimens";

export const tokenSource = getTokenSource({ css, file: "src/styles/tokens.css" });
```

Pass `source={tokenSource}` to every specimen. The `?raw` import is what makes
the token file a tracked dependency of the pages that document it, so a token
edit re-renders them in dev. Without any configuration the components read
`@blocks-md/core`'s tokens.css instead, which is correct only if that is the
file your site actually loads.

## Props that matter

- `group` is a **prefix**, not a list: `group="ink"` collects `--blocks-ink`,
  `--blocks-ink-2`, `--blocks-ink-dim`, `--blocks-ink-faint`. Prefer it —
  a token added to the file later joins the ramp with nothing edited. `tokens`
  is the escape hatch for a set that is not a prefix; the two cannot be
  combined.
- `on` is the plane the ratios are measured against, and the card is painted
  with it when the card's own labels survive there. Change it and every number
  in the block changes, because it is a real measurement.
- `use` (`text` | `non-text` | `decorative`) is the only input that is not
  derived, because it cannot be: 1.31:1 is a failure for body text and is
  correct for a hairline divider. Grade a divider as `text` and the specimen
  will honestly report a failure that is not one.
- `themes` defaults to both. Pass `themes={["dark"]}` on a page that pins a
  theme.

## Failure modes you will meet

Every one of these is a build error with the fix in the message — they are not
warnings and they are not meant to be worked around:

- *"has nothing to show … it looks finished"* — an empty ramp. Name a group
  that exists.
- *"which the colour specimen cannot measure"* — the value carries alpha, is a
  `color-mix()`, or is relative colour syntax. Its contrast depends on
  something no token file knows. Store the composited result as an opaque hex.
- *"resolves to different tokens in different themes"* / *"one label cannot
  describe both"* — the specimen would print one theme's name against another
  theme's value. Declare the token for both themes.
- *"no longer matches"* — from `assertSpecimenMarkup`: a pasted block has gone
  stale. The current block is in the message; paste it. (A block quoted inside
  a fenced or inline code span is an example, not a paste, and is skipped —
  so documenting the markup never trips this.)
- *"containing a blank line"* — a caption or sample written as two paragraphs.
  A specimen is one HTML block, and CommonMark ends an HTML block at the first
  blank line. Write one paragraph; the guard will not reflow it for you.

## Anti-patterns

- **Do not restyle a swatch's fill or a bar's width in CSS.** Those come from
  inline `var()` and are the specimen. A `background-color` rule on
  `.blocks-specimen-swatch__fill` replaces the subject with your own opinion
  of it.
- **Do not hand-edit an emitted block.** It is machine output that a guard
  re-derives; an edit is either reverted or a build failure.
- **Do not put two contradictory theme mechanisms on one page.** Pin with
  `color-scheme` (the kit's theming API) and, if you pin against the OS, mark
  the scope with `data-blocks-specimen-theme` so the printed half agrees with
  the painted half.
- **Do not add a sentence to a token page that the specimen could have
  derived** — that is where drift comes back in.
