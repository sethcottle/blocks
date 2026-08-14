# AGENTS.md — using @blocks-md/core in a consuming project

This file ships inside the npm package and is written for agents (and humans)
working in a project that **consumes** blocks components — the components live
inside rendered markdown/MDX (tabs, disclosures, callouts, footnote previews).
Contributing to the kit itself is governed by the AGENTS.md at the root of
https://github.com/sethcottle/blocks, not this file.

@blocks-md/core is the versioned foundation under every blocks component:
design tokens, base styles, and framework-neutral behaviors. Component skins
are installed as source and import from this package, so accessibility fixes
land here and reach your project as a normal dependency update — keep this
package current.

The eventual install is `npx shadcn@latest add @blocks/<name>`, but the
`@blocks` namespace is not hosted yet, so that command cannot resolve today:
skins are copied out of `registry/src/astro/<name>/` in the repository. Do
not "fix" a failing add command by inventing a registry URL.

## Import paths

The package exports exactly these paths (there is no bare `@blocks-md/core`
root import):

| Path | What it is |
| --- | --- |
| `@blocks-md/core/styles/blocks.css` | Single stylesheet entry: cascade-layer order + tokens + base. Import this one. |
| `@blocks-md/core/styles/tokens.css` | Tokens only (`@layer blocks.tokens`) — unusual pipelines only. |
| `@blocks-md/core/styles/base.css` | Base only (`@layer blocks.base`) — unusual pipelines only. |
| `@blocks-md/core/behaviors/<name>` | One behavior module per interactive component — framework-neutral TypeScript, compiled to ESM with its `.d.ts` beside it. |

Behavior modules are either custom elements or init functions — the skin you
installed already imports the right one:

```ts
// Custom element: importing defines <blocks-tabs> (guarded — importing twice is safe)
import "@blocks-md/core/behaviors/tabs";

// Init function: call once per page; options (including all UI strings) on the first call win
import footnotePreview from "@blocks-md/core/behaviors/footnote-preview";
footnotePreview({ strings: { referencePrefix: "Fußnote " } });
```

## The styles import (do not skip it)

Import once per site, before any component CSS — usually in the root layout:

```astro
---
import "@blocks-md/core/styles/blocks.css";
---
```

Its first rule declares `@layer blocks.tokens, blocks.base, blocks.components;`
— the cascade contract every component stylesheet relies on. Loading it late
(or not at all) leaves component sheets in an undeclared layer order; the HTML
stays correct, but the kit's styling and focus ring are gone. It must load
exactly once, not once per component.

## Theming contract

1. Every knob is a `--blocks-*` custom property; all kit CSS lives in the `blocks.*` layers at zero specificity, so any unlayered rule you write wins — never fight specificity, never use `!important` against the kit.
2. Colors are declared once with `light-dark()`; the kit default is `color-scheme: light dark` (follows the OS). Pin a theme by setting `color-scheme: light` or `color-scheme: dark` on any ancestor — that is the kit's own theme switch, and it takes a `[data-theme]` attribute or a toggle directly. There is no selector-level theme plumbing in the kit and none may be added.
3. **The color defaults are shadcn/ui's, and each color with a counterpart there is bridged to your variable** — `--blocks-bg-ground: var(--background, light-dark(#ffffff, #0a0a0a))`. Define the shadcn variables and the kit paints your palette; define none and it paints the measured fallback. Opt one token out by redeclaring it with a plain `light-dark()`. The exception is `--blocks-focus`, which does not bridge `--ring` — shadcn's light `--ring` measures 2.58:1 on their own `--background` where a focus indicator owes 3:1 — so opt that one in explicitly with `--blocks-focus: var(--ring)` after measuring yours.
4. **On Tailwind v4, add the two reconciling lines: `:root { color-scheme: light }` and `.dark { color-scheme: dark }`.** Tailwind toggles a `.dark` class and a class cannot move `color-scheme`, so without them the bridged tokens go dark while the unbridged ones and every UA control (form controls, scrollbars, caret) stay light. Measured in that state: `--blocks-focus` and `--blocks-bg-ground` both compute `rgb(10, 10, 10)` — a focus ring at 1:1 on its own background.
5. Override global tokens on `:root` (`--blocks-accent`, `--blocks-ink`, …); every pair in `tokens.css` carries a measured WCAG contrast ratio, and that ratio describes the fallback the kit ships — redefine a bridged variable and you own the ratio that results. Re-measure when you change one, both themes.
6. Component-local knobs (`--blocks-tabs-*`, `--blocks-callout-edge`, …) are the per-instance API; set them inline or on a wrapper. Each component's doc lists its knobs.
7. Style parts through `data-blocks-part="<component>-<part>"` attributes, never through the kit's internal class names.
8. Fonts: supply faces through the `--blocks-font-*-face` hooks; the kit never names a webfont.
9. Motion: compose from `--blocks-dur-*` / `--blocks-ease-*` / `--blocks-motion-scale`; reduced motion is already centralized in the tokens — do not add your own `prefers-reduced-motion` override of them.
10. Spacing and type are roles, not sizes (`--blocks-space-*` on a 4px grid, `--blocks-fs-prose` etc.); retune the ramp, don't hardcode px in part selectors.
11. Partial adoption works: load-bearing tokens have inline fallbacks (`var(--blocks-ink, CanvasText)`), so components render legibly even before `blocks.css` loads — but that fallback state is not the kit.

## SSR / hydration

- There is no hydration step and nothing to mismatch. Server-rendered (or
  statically built) HTML is the **complete, correct document** — a tab set is
  served as a run of headed sections, a disclosure is a native `<details>`.
  Behaviors read that DOM and enhance it in place; they render nothing at
  import time.
- Enhancement gates on `data-blocks-ready`, set by the runtime only when the
  behavior is provably attached. Never set it in markup and never pre-render
  the enhanced state (tablist markup, `hidden` attributes, popover wiring) "to
  avoid the flash" — the brief flash of full content is by design; shipping
  the enhanced state from the server hides content from every user whose
  JavaScript fails.
- Client-side / view-transition routers are safe: custom elements re-initialize
  via `connectedCallback` on every body swap, and init-function behaviors are
  window-keyed so duplicate bundles or repeated calls cannot double-bind.
- Behaviors query capabilities (Popover API, `matchMedia`) live at the moment
  of use; there is no build-time browser detection to configure.

## Accessibility non-negotiables (for consumers)

The kit's accessibility guarantees survive only if the consuming project holds
these lines:

- **Never remove alt/label props, and never pass them empty.** Props like a
  tab set's `label`, a disclosure's `summary`, or an image's `alt` become the
  accessible names; build guards will refuse blank ones — do not "fix" the
  build by deleting the guard call.
- **Never suppress the focus ring.** No `outline: none`, no
  `:focus { outline: 0 }`, no focus-ring "reset" over kit components. The ring
  ships in `base.css` on `:focus-visible`; components may adjust
  `outline-offset` only.
- **Keep visually-hidden text.** Spans with `.blocks-visually-hidden` are the
  accessible names (document text survives machine translation; `aria-label`
  does not). Do not strip them as "empty-looking" markup and do not replace
  them with `aria-label`.
- **Keep `[hidden]` meaning hidden.** Do not write `display` rules on elements
  the kit collapses (e.g. tab panels); component sheets restate `[hidden]`
  deliberately, and a stray `display: block` shows every panel forever.
- **Localize through the `strings` option**, never by editing behavior modules
  or hardcoding text over the top — behaviors ship every human-readable string
  overridable, with English defaults.
- **Update, don't fork.** A11y fixes ship as versioned updates to this
  package. If you must patch a behavior locally, upstream the fix — a forked
  copy stops receiving them.
