# blocks — Component & Token Conventions

This is the contract every component in the kit implements. It is normative:
"MUST" means a PR that violates it does not merge. When a rule needs breaking,
add a DECISIONS.md entry explaining what was measured and why.

blocks is the accessible component kit for the **content layer** — the
components that live inside rendered markdown/MDX (footnote previews, narration
players, image annotations, tabs, disclosures, figures). Positioning: Base UI
covers your app chrome; blocks covers your words.

## 1. The progressive-enhancement invariant (the kit's core product)

1. **Served HTML is a complete document.** Nothing is hidden that only a script
   can reveal. A component with JavaScript disabled must be *correct*, not
   degraded: a tab set is a run of headed sections, a disclosure is a native
   `<details>`, an embed facade is a real link/form to the real destination.
2. **Enhancement is gated on a ready attribute.** The runtime sets
   `data-blocks-ready` on the component root when (and only when) behavior is
   provably attached. Component CSS may hide/rearrange **only** under
   `[data-blocks-ready]`. Accessible names are rewritten only after the
   intercept is attached — a control whose name outlives its behavior is worse
   than no enhancement.
3. **`[hidden]` is restated at class specificity** in every component stylesheet
   (`.blocks-tabs [hidden] { display: none }`) so an author `display` rule can
   never silently defeat it. Prefer `hidden="until-found"` wherever content is
   collapsed, so find-in-page and fragment navigation keep working (pair with a
   `beforematch` handler).
4. **`@media print` restores the served arrangement** — all panels visible,
   headings unhidden — by specificity, never `!important`.
5. **Every component ships a `@media (forced-colors: active)` block** verifying
   its states survive Windows High Contrast (state carried by shape/border/
   text, with `CanvasText`/`Highlight` system colors where needed).

## 2. Tokens

- All global tokens are namespaced `--blocks-*` and declared on
  `:where(:root, .blocks)` inside `@layer blocks.tokens` — zero specificity, so
  any unlayered consumer declaration wins without fighting.
- Layer order is declared once, first, in `blocks.css`:
  `@layer blocks.tokens, blocks.base, blocks.components;`
- **Colors are defined once with `light-dark()`**:
  `--blocks-ink: light-dark(<light>, <dark>)`. The kit default is
  `color-scheme: light dark` (respect the OS). Consumers pin a theme by setting
  `color-scheme: light` / `dark` on any ancestor — this works identically for
  `data-theme` attributes, Tailwind's `.dark`, or OS preference. No
  `:root[data-theme]` triple-selector patterns anywhere in the kit.
- **Every color pair ships a measured WCAG contrast ratio in a comment**,
  computed with the relative-luminance formula for both themes. Never estimate.
  When oklch gamut mapping is involved, compute both the spec chroma-reduction
  map and the per-channel clamp, and record the lower ratio.
- Core vocabulary (defaults live in `packages/core/src/styles/tokens.css`):
  - Text ramp: `--blocks-ink`, `--blocks-ink-2`, `--blocks-ink-dim`, `--blocks-ink-faint`
  - Planes: `--blocks-bg-ground`, `--blocks-bg-raised`, `--blocks-bg-row`
  - Accent: `--blocks-accent`, `--blocks-accent-on`
  - Lines: `--blocks-rule`, `--blocks-rule-strong`, `--blocks-hairline` (1px)
  - Interaction: `--blocks-focus`
  - Type: `--blocks-font-display|text|mono` falling through
    `--blocks-font-*-face` hooks; sizes `--blocks-fs-micro|meta|small|body|prose|lede|title`
    (fluid sizes use `clamp()` with a rem term for zoom safety);
    `--blocks-lh-*`, `--blocks-weight-*`, `--blocks-tracking-*`
  - Space: `--blocks-space-1` … `--blocks-space-24` on a 4px grid, in rem
  - Radii: `--blocks-radius-1|2|3|pill`
  - Motion: `--blocks-dur-instant|fast|base|slow`, `--blocks-ease-out|in-out|snap`,
    composites `--blocks-transition-quick|base`, and `--blocks-motion-scale`
- Component-local knobs (`--blocks-tabs-*`, `--blocks-callout-edge`, …) are the
  per-instance API; document them in the component's doc page.
- Load-bearing tokens get an inline fallback at the consumption site for
  partial adoption: `color: var(--blocks-ink, CanvasText)`.
- **No hex, no raw duration, no font stack in component CSS. Ever.** Components
  ask for what a thing *is* (`--blocks-fs-prose`), never how big it is.
- Breakpoints cannot be custom properties; use these rem literals and mark each
  use with `/* bp */`: 34rem, 46rem, 64rem, 76rem.

## 3. Reduced motion — by composition, not duplication

Component CSS **never** writes its own `prefers-reduced-motion` query.
`tokens.css` centrally zeroes every `--blocks-dur-*`, collapses easings to
`steps(1, end)`, and sets `--blocks-motion-scale: 0` under reduced motion.
Components compose all motion from those tokens and multiply decorative
transforms by `--blocks-motion-scale` (`rotate(calc(90deg * var(--blocks-motion-scale)))`).
Exception: when a property IS the state (a caret angle), exempt it explicitly
and comment why — reduced motion removes travel, never state. JS reads
`matchMedia('(prefers-reduced-motion: reduce)')` **live** — never a cached
boolean, never the CSS token.

## 4. Base layer

`base.css` (`@layer blocks.base`) ships exactly the primitives components rely
on, all selectors wrapped in `:where()`: border-box, the button/img/list
resets, `font: inherit` on form controls, the focus ring
(`:focus-visible { outline: 2px solid var(--blocks-focus); outline-offset: 2px }`),
and utilities `.blocks-visually-hidden`, `.blocks-tabular`. Never ship a
universal `* { animation-duration: 0.01ms !important }` catch-all — that is an
app-level policy, published separately as opt-in.

## 5. Semantics and naming

- Meaning is document text, never ARIA-only: prefer visually-hidden spans over
  `aria-label` (text survives machine translation and composes into accessible
  names). Two-channel cues always (WCAG 1.4.1): never color alone.
- Target sizes: 44×44px ideal, 36×36px floor, with the 24px-spacing exception
  computed, not assumed. Show the arithmetic in a comment.
- Custom elements are named `blocks-<component>` (e.g. `<blocks-tabs>`); define
  with a guarded `customElements.define`. Runtime registries that must survive
  duplicate bundles are keyed on `window`, not module scope, and re-init must
  survive client-side router body swaps (listen for `astro:page-load` when
  present; never rely on module top-level querySelectorAll alone).
- Every element a themer might target carries `data-blocks-part="<component>-<part>"`.

## 6. Strings & i18n

No hardcoded UI strings in behaviors. Every human-readable string (announcement
text, fallback labels, key hints) is a prop/option with an English default,
grouped in a single `strings` object per component. Docs show the full strings
surface so translators can override everything.

## 7. Behaviors (packages/core)

Interactive logic lives in `packages/core/src/behaviors/<name>.ts` as
framework-neutral vanilla TS operating on DOM + data attributes — no framework
imports, ESM only, strict TS. One default export: the custom element class or
an `init(root, options)` function. Astro/React/Svelte skins are thin wrappers
that render the served HTML and import the behavior. A11y fixes land in core so
they reach consumers as versioned npm updates.

## 8. Build-time guards

Port the seth-future guard philosophy: accessibility invariants are **build
errors with corrective messages**, not lint warnings — a blank disclosure
summary, an unlabelled tab set, an image without intrinsic dimensions must
refuse to build, and the error must name the file and print the fix. Guards
live beside the component (`registry/src/astro/<name>/guards.ts` or inline in
frontmatter).

## 9. The canonical component doc (write once, serve four ways)

Every component has exactly one `docs/components/<name>.md`. It feeds the docs
site, llms-full.txt, the registry `docs` field, and the future MCP server.
Structure (all sections required):

```markdown
---
name: <kebab-name>
title: <Human Name>
description: <one line, agent-facing — this is what an AI reads in an index>
category: <content|media|navigation|utility>
a11y_summary: <one line: the accessibility story>
---
## Install        — npx shadcn add @blocks/<name> + manual path
## Usage          — minimal complete example per target (Astro first), imports included
## Props          — table: name / type / default / description
## Anatomy        — the required element tree with data-blocks-part names
## Theming        — component-local tokens table + a data-part styling example
## Accessibility  — semantics, keyboard table, screen-reader behavior, what the
                    build guards enforce; support-matrix placeholder table
                    (NVDA/Firefox, JAWS/Chrome, VoiceOver/Safari, TalkBack — "not yet verified" until tested)
## Anti-patterns  — explicit do-nots with the failure each causes
```

## 10. Definition of done for a component extraction

1. Served-HTML-complete; ready-attribute gating; `[hidden]` restated; print
   restore; forced-colors block.
2. Zero un-namespaced tokens; zero hex/raw durations; measured ratios in
   comments carried over or re-measured.
3. Strings object; no English baked into behavior code.
4. `data-blocks-part` on every themeable element.
5. Canonical doc written; registry item JSON written; build guards ported.
6. `pnpm check` green (astro check + tsc across the workspace).
