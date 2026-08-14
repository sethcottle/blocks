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
- **The default palette is shadcn/ui's, and every color with a counterpart
  there is bridged** (DECISIONS 20). The shape is exactly:
  `--blocks-<name>: var(<their variable>, light-dark(<light>, <dark>))` — the
  consumer's variable when the page defines it, the kit's measured default
  when it does not. The rules that follow it are all normative:
  - **The bridge hands over the color AND its measurement.** A recorded ratio
    describes the *fallback*, which is the value the kit ships and the only
    one it can measure. A consumer who redefines `--foreground` owns the ratio
    that results. Say so where a ratio is recorded; never state a ratio for a
    value the kit does not declare.
  - **Bridge by VALUE, not by role name.** `--blocks-bg-row` is the hover
    plane, whose role is shadcn's `--accent` — it bridges `--muted`, which
    carries the identical value in every shadcn theme, because `--accent` is
    the likeliest name on an arbitrary page to already hold a brand color and
    a chromatic plane voids every ink ratio measured against it. A token with
    no true counterpart (`--blocks-ink-2`, `--blocks-ink-dim`,
    `--blocks-rule-strong`, the leaders, selection, the two small radii) is
    **not** bridged to the nearest-looking one; it is derived by an arithmetic
    written down beside it and then measured.
  - **`--blocks-bg-row` is the kit's only adjacent plane, so it is the answer
    for any surface that must step away from the card without owing a contrast
    floor** — a picture mat, a hovered card body (DECISIONS 21, 27), as well as
    the hovered row it is named for. Not `--blocks-bg-ground`: under the
    shadcn palette that is *identical* to `--blocks-bg-raised` in light
    (`#ffffff` on `#ffffff`) and sits *below* it in dark (`#0a0a0a` behind
    `#171717`), so a plate painted on it reads as a hole punched through the
    card in one theme and as nothing at all in the other.
  - **A `.dark` class cannot move `color-scheme`.** With the bridge live,
    bridged tokens follow the consumer's class while every unbridged
    `--blocks-*` token and every UA control follow `color-scheme`. The kit does
    not adopt `.dark`; the consumer reconciles the two in two lines
    (`:root { color-scheme: light } .dark { color-scheme: dark }`), and any
    doc that shows a Tailwind v4 setup must show them.
- **`--blocks-focus` is the one color that does not inherit its shadcn
  counterpart.** It does not bridge `--ring`: shadcn's light `--ring` measures
  2.58:1 on their own `--background` (2.37:1 on the hover plane), under the
  3:1 WCAG 1.4.11 asks of a focus indicator. The kit's default is measured and
  compliant in both themes; consumers who have checked their own ring opt in
  with one declaration, `--blocks-focus: var(--ring)`. A focus ring may never
  be inherited into a failure.
- **Every color pair ships a measured WCAG contrast ratio in a comment**,
  computed with the relative-luminance formula for both themes. Never estimate.
  When oklch gamut mapping is involved, compute both the spec chroma-reduction
  map and the per-channel clamp, and record the lower ratio. Compute with
  `packages/specimens/src/colour.ts` (dependency-free, runs under
  `node --experimental-strip-types`) so a comment and a specimen cannot
  disagree by construction. **Changing a palette value invalidates every ratio
  measured against it, in every file** — recompute them all, or the kit's
  central honesty claim is false in the files nobody reopened.
- **Floors, so a recorded ratio can be read against something:** body and
  meaningful text ≥ 4.5:1 (the kit's ramp mostly clears 7:1 — keep AAA where
  the value allows and say where it does not); non-text meaningful UI and focus
  indicators ≥ 3:1 (WCAG 1.4.11); purely decorative hairlines have no floor and
  must say so where they are recorded.
- Core vocabulary (defaults live in `packages/core/src/styles/tokens.css`):
  - Text ramp: `--blocks-ink`, `--blocks-ink-2`, `--blocks-ink-dim`, `--blocks-ink-faint`
  - Planes: `--blocks-bg-ground`, `--blocks-bg-raised`, `--blocks-bg-row`
  - Accent: `--blocks-accent`, `--blocks-accent-on`
  - Lines: `--blocks-rule`, `--blocks-rule-strong`, `--blocks-hairline` (1px)
  - Interaction: `--blocks-focus`
  - Type: `--blocks-font-display|text|mono` falling through
    `--blocks-font-*-face` hooks; sizes
    `--blocks-fs-micro|meta|small|body|prose|lede|title|display|hero`
    (fluid sizes use `clamp()` with a rem term for zoom safety);
    `--blocks-lh-*`, `--blocks-weight-*`, `--blocks-tracking-*`, and
    `--blocks-label-transform` — casing is a semantic choice, see §5
  - Space: `--blocks-space-0` … `--blocks-space-32` on a 4px grid, in rem —
    the number IS the grid step, so the scale is sparse above 6 (…8, 10, 12,
    16, 20, 24, 32) and a missing step means nothing in the kit needed it
  - Radii: `--blocks-radius-0|1|2|3|pill`
  - Motion: `--blocks-dur-instant|fast|base|slow|slower`,
    `--blocks-ease-linear|out|in-out|snap|snap-hard`, composites
    `--blocks-transition-quick|base|snap`, and `--blocks-motion-scale`
  - Layout: `--blocks-measure`, `--blocks-measure-caption`,
    `--blocks-width-column`, `--blocks-width-wide`, `--blocks-gutter`
  - Leaders, selection, scrollbars: `--blocks-leader`,
    `--blocks-leader-active`, `--blocks-selection-bg|fg`,
    `--blocks-scrollbar-thumb|track`
  - Consumer accent correction: a brand hex is never painted raw. It goes in
    as `--blocks-project-accent` and comes out of `.blocks-accent-scope` as
    `--blocks-project-accent-safe`, with oklch lightness pinned into a legible
    band and hue and chroma untouched. Raw is not safe by inspection: `#4B00FA`
    measures 2.53:1 on the kit's dark ground.
- Component-local knobs (`--blocks-tabs-*`, `--blocks-callout-edge`, …) are the
  per-instance API; document them in the component's doc page.
- Load-bearing tokens get an inline fallback at the consumption site for
  partial adoption: `color: var(--blocks-ink, CanvasText)`. **Which sites
  carry one is a rule, not a judgement call: shorthands and geometry always;
  inherited properties and transitions never.** A failed `var()` is invalid at
  computed-value time, which takes the *whole declaration* with it — so
  `border: var(--blocks-hairline) solid var(--blocks-rule)` with no fallbacks
  resets `border-style` to `none`, and `padding: var(--blocks-space-4)` resets
  to `0` and puts text against the edge of the box. An inherited property
  (`color`, `font-size`) falls back to the inherited value, which is a
  reasonable page, and a transition that drops is no motion at all, which is
  never worse than the alternative. The fallback must equal the token it
  stands in for, including the full `clamp()` for a fluid one.
- **Exception, and it points the other way:** where a literal fallback would
  *animate* for a reader who asked for no motion under partial adoption, the
  safe resolution is the one that does nothing. `--blocks-motion-scale` takes
  inline fallback `0` at every consumption site (with the token layer absent
  there is no reduced-motion signal reaching the CSS at all), and
  `--blocks-narration-meter-beat` carries no fallback at all
  (DECISIONS 11).
- **No hex, no raw duration, no font stack in component CSS. Ever.** Components
  ask for what a thing *is* (`--blocks-fs-prose`), never how big it is.
- Breakpoints cannot be custom properties; use these rem literals and mark each
  use with `/* bp */`: 34rem, 46rem, 64rem, 76rem (and `33.999rem` where a
  `max-width` companion is unavoidable). A **container** query is not a
  breakpoint and is not held to the set — its threshold is a measurement of
  the component's own content, so it may be any value, provided the arithmetic
  that produced it is written beside it.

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
resets, `font: inherit` on form controls, the focus ring, and utilities
`.blocks-visually-hidden`, `.blocks-tabular`. The ring is
`outline: 2px solid var(--blocks-focus, CanvasText)` at `outline-offset: 2px`
on `--blocks-radius-1`, plus a `0 0 0 4px var(--blocks-bg-ground, Canvas)`
box-shadow that fills the gap the offset opens. Outlines paint over
box-shadows, so what the shadow adds is a ground-coloured moat, and that is
what keeps the ring readable when the focused element sits on the hover plane
or on a per-instance accent. It is also why a component may adjust
`outline-offset` and nothing else. Never ship a
universal `* { animation-duration: 0.01ms !important }` catch-all — that is an
app-level policy, published separately as opt-in.

## 5. Semantics and naming

- Meaning is document text, never ARIA-only: prefer visually-hidden spans over
  `aria-label` (text survives machine translation and composes into accessible
  names). Two-channel cues always (WCAG 1.4.1): never color alone.
- **Casing is a semantic choice, so component CSS never declares
  `text-transform`.** Chrome computes accessible names *and* `StaticText` runs
  from RENDERED text, so `text-transform: uppercase` on a label whose source
  says `Note` hands the platform `NOTE`, and no attribute can take it back —
  `aria-label` cannot rename a text run. Micro labels therefore route casing
  through the token — `text-transform: var(--blocks-label-transform, none)`,
  or through a component knob that chains to it, as `meta-list` and
  `table-of-contents` do — and `check-distribution` refuses a RAW declaration
  in registry CSS. The point is that no casing is applied without a consumer
  being able to switch it off in one line, not that the declaration takes one
  exact shape. The kit's
  default is `none` because both sides point one way: some screen readers
  spell a short run of capitals out, and all-caps flattens the word shape
  low-vision and dyslexic readers depend on most. What actually says "label"
  is `--blocks-tracking-micro`, the weight and the dim ink, all of which stay.
  This shipped wrong in twelve declarations across ten components while four
  places in the repo asserted it was cosmetic (DECISIONS 24) — a claim about
  the tree is only ever settled by reading the tree back.
- Target sizes: 44×44px ideal, 36×36px floor, with the 24px-spacing exception
  computed, not assumed. Show the arithmetic in a comment.
- Custom elements are named `blocks-<component>` — the component's **full**
  name, never an abbreviation of it (`<blocks-table-of-contents>`, not
  `<blocks-toc>`), and the same full name spells the parts and the
  component-local tokens. Define with a guarded `customElements.define`.
  Runtime registries that must survive duplicate bundles are keyed on
  `window`, not module scope, under a **namespaced** key
  (`"blocks-tabs/id-sequence"` — the registry root is a `Symbol.for()` entry
  shared with anything that resolves the same symbol, so a bare key is the one
  a future module can collide with). Re-init must survive client-side router
  body swaps (listen for `astro:page-load` when present; never rely on module
  top-level querySelectorAll alone).
- Every element a themer might target carries `data-blocks-part="<component>-<part>"`.
- One concept, one prop name, across the whole kit. The heading a component
  renders is `heading` and the level the page chooses for it is `headingLevel`
  — in every component that has one.

## 6. Strings & i18n

No hardcoded UI strings in behaviors. Every human-readable string (announcement
text, fallback labels, key hints) is a prop/option with an English default,
grouped in a single `strings` object per component. Docs show the full strings
surface so translators can override everything. A string a consumer might want
to translate is never a bare scalar prop or a value baked into a variant
record — it belongs in `strings`, under the same key wherever the same thing
is said.

**The new-tab announcement is one contract, kit-wide.** The key is `newTab`,
the value is `" (opens in a new tab)"`, and **the leading space lives in the
string, never in the markup** — a translator writes one localized value and
applies it everywhere, so a template that supplies its own space would render
a double space in one component and a missing one in the next ("littlelink.io"
run together with "(opens in a new tab)" as one word). The span carrying it is
visually hidden document text with a `data-blocks-part="<component>-new-tab"`
hook, in every component that announces a new tab.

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

**Guard parity across authoring paths.** A component doc that publishes a
copy-whole HTML block for component-free markdown pages owes that path an
`assert<Name>Markup(body, file, format)` — the same invariants the props path
refuses, checked against the raw source string, with the same message shape.
Otherwise the kit's headline promise is true on one authoring path and false on
the other it publishes. Where a guard is genuinely impossible, **delete the copy
block** rather than shipping an unguarded one, and record the choice in
DECISIONS. This is DECISIONS 18's "a pipeline refusal is as strict as the
skin's guard", applied to the copy-paste path. (Two components — carousel and
narration — do not satisfy this yet; DECISIONS 19.6.)

**Guards run at three levels, and all three are build errors.** Beside the
component, as above. At the end of a package's own build:
`packages/core/scripts/check-dist.mjs` expands core's wildcard
`./behaviors/*` export against what `tsc` just emitted, and re-derives the
`sideEffects` list by finding `customElements.define` in each source. Both of
those fail *silently* — a dropped side-effect entry lets a bundler conclude
the module is pure and ships a component with no script and no error. And
across the whole distribution surface: `scripts/check-distribution.mjs`, whose
seven sections are the registry index against its item documents (1), the
component docs against §9 (2), the package docs (3), llms.txt against the
docs' own frontmatter (4), raw `text-transform` in registry CSS (5), every
`exports` target against what is on disk and what `files[]` packs — including
every relative specifier inside the emitted `dist/`, which is the only check
here that opens a file rather than asking whether one exists (6), and the
manifest fields a publish needs at all (7).

**`pnpm build` runs before the last two**, because they read emitted files and
`dist/` is gitignored. A check that infers what a build *would* emit rather
than opening what it did is how 66 unresolvable `.ts` specifiers reached four
publishable packages with every other check green (DECISIONS 29).

**A guard is not landed until it has been proved by breaking something.**
Write it, then break a real file on purpose and watch it fail. A guard that
has only been read has only been believed — and four in one session were
written wrong and passed a deliberately broken tree: the casing sweep sat
after check-distribution's success exit; the shelf's singular-disclosure guard
keyed on an attribute the card never stamps; the framework-suffix guard was
written below the `continue` that a malformed item trips first; and
`check-dist.mjs` confirmed that promised files existed without ever opening
one.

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

`a11y_summary` carries more weight than its one line suggests: the
accessibility-tree audit's checks for a component are written from it, not
from the component's source (DECISIONS 23). A check written from the source
can only agree with whatever the source already does, and the one time an
expectation was invented from what a control *looks like* it contradicted a
component that had chosen its semantics deliberately. So write a claim
something can be pointed at — "the marker is a link, navigation and never a
toggle" — rather than a statement of general good intentions.

## 10. Definition of done for a component extraction

1. Served-HTML-complete; ready-attribute gating; `[hidden]` restated; print
   restore; forced-colors block.
2. Zero un-namespaced tokens; zero hex/raw durations; measured ratios in
   comments carried over or re-measured.
3. Strings object; no English baked into behavior code.
4. `data-blocks-part` on every themeable element.
5. Canonical doc written; registry item JSON written; build guards ported.
6. `pnpm build`, then `pnpm check` (astro check + tsc across the workspace)
   and `pnpm check:distribution` (registry, docs, llms.txt, exports, publish
   metadata) green — in that order, per §8.
7. At least one claim in `packages/a11y/src/checks.ts`, written from the doc's
   `a11y_summary` and read back out of Chrome's computed tree. The audit
   asserts its own coverage against `docs/components/*.md`, so this is not
   optional: a component without a check fails the run rather than shipping
   unaudited with everything green. A claim about a *transition* drives the
   transition — the rest state of a state machine is the half that already
   works.
8. §11 satisfied: anything the behavior writes outside its own subtree, binds
   on `document`/`window`, or puts in the top layer is declared in its doc's
   Composes-with line and in the §11.4 table.

## 11. Composition

These components do not live alone. They live inside one article, inside each
other, and the surfaces that make a single component correct — a document-level
key, the top layer, an attribute on somebody else's element — are shared. This
section is normative for anything in `packages/core/src/behaviors/`.

Every component here passed its own review and was correct alone; five of the
seventeen defects the 2026-08-11 systems review found were composition
defects, and none of them was visible from inside one component.

### 11.1 What may nest inside what

The kit's components are **content**, so the default is that anything may
appear inside anything: a code fence, a figure, a carousel or a table of
contents' target heading inside a tab panel is an ordinary editorial page, not
a corner case, and a behavior that assumes otherwise is wrong.

The exceptions are few, and each is a genuine one:

| Do not nest | Why |
|---|---|
| A tab set inside a tab panel | Two tablists with one keyboard model; the inner set's panels are indistinguishable from the outer's to a reader moving by tab. |
| A shelf, filmstrip or scroll region inside another scroll container **on the same axis** | The inner scroller eats the gesture and the outer one never reaches its end; neither is reachable by keyboard without leaving the other. |
| More than one `<blocks-lightbox>` on a page | It enhances the whole document by design (§11.3); a second is dead weight whose options apply to nothing. |
| A component's root inside its own part | Parts are a themer's contract, not a nesting slot. |

Anything else composes, and the behaviors are responsible for making it so.

### 11.2 A behavior must not cache a fact about DOM it does not own

Ask at the point of use, or subscribe. A snapshot taken at attach time is a
claim that nothing else on the page writes to that DOM — and in this kit
several things do, milliseconds later and at any time afterwards.

- If the fact is about the **served document** (did the author write a
  `tabindex` here?), it may be read once, because nothing in the kit changes
  it. Say so in a comment.
- If the fact is about the **rendered page** (is anything inside this focusable?
  does this overflow?), it is live. Recompute it at every write, and watch for
  changes with a `MutationObserver` scoped to the subtree you are answering
  about. Prefer the observer over a cross-component event: an event needs every
  neighbour to remember to dispatch it, which is a contract enforced by nothing.
- **Ask the question you mean.** A selector answers "does this element carry
  the attribute", which is rarely the question. `[tabindex]` matches
  `tabindex="-1"`, which means *programmatically focusable and deliberately out
  of the tab sequence* — the opposite of "already reachable by Tab" — and this
  kit stamps exactly that on every heading a table of contents spies. Where the
  platform exposes the resolved answer (`HTMLElement.tabIndex`,
  `Element.matches(":modal")`, a measured `scrollWidth`), use it.
- **The first frame is a change too.** A behavior that measures layout reports
  its first answer from a `ResizeObserver` callback, which lands *after* the
  neighbouring element's `connectedCallback` has returned. Any answer computed
  during `connectedCallback` about a neighbour's measurement is already stale
  for the panel every reader sees first.

### 11.3 Who owns the document, the keyboard and the top layer

**Writing outside your own subtree is allowed, and must be declared.** Three
behaviors legitimately enhance the whole document (§11.4 names them); that is
the design, because a lightbox that only enhanced its own children would have
to be rendered inside every figure. The rules:

1. **Declare it.** Every document-wide write, document/window listener and
   top-layer surface goes in the §11.4 table, in the behavior's file header,
   and in one "Composes with" line in the component's doc.
2. **Page-wide means page-owned.** A behavior that claims document-wide
   elements is the page's single owner of them. A second instance takes
   nothing, says so in the console naming exactly which of its options are
   being ignored, and stands by; teardown **hands the page over** to the
   standby rather than dropping it. Stripping an enhancement page-wide because
   one element was removed is the failure this rule exists to prevent.
3. **A document-level key binding must veto rather than assume.** Walk
   `composedPath()` and do not act when the path crosses:
   - an editable, a form control, or an element whose role already answers the
     key;
   - **a focusable element with somewhere to scroll**
     (`tabIndex >= 0 && (scrollWidth > clientWidth || scrollHeight > clientHeight)`)
     — this is the behavioral test, and it is required *instead of* a role
     list, because every focusable scroll container this kit mints is
     `role="group"` and so is the narration player's own floating control;
   - **a modal `<dialog>` that does not contain the thing the key would
     operate.** The general rule, which is not negotiable: *a page-wide
     shortcut must not act for a region the platform has declared inert.*
4. **At most one modal top-layer surface at a time**, and non-modal top-layer
   surfaces (popovers) yield to it: close, or suppress themselves, while a
   modal is open, and do not open while one is. `showModal()` makes the rest
   of the document inert, so anything still painted outside it is unreachable
   by every input the reader has. *Not yet fully implemented:* a
   footnote-preview panel that was already open when a modal opened stays open
   behind it — unreachable, and nothing closed it. See DECISIONS 19.6 for why
   the other half of this rule is already satisfied by inertness and what the
   remaining half needs.
5. **Replacing a platform navigation means replacing all of it.** An
   enhancement that intercepts a fragment link owes the reader every step the
   platform performed — including the reveal algorithms: `hidden="until-found"`
   ancestors (fire `beforematch`, then drop the attribute) and closed
   `<details>` ancestors (set `open`), outermost first, **before** anything is
   measured. `pushState` performs no fragment navigation, so nothing else runs
   them. Enhancement that can only subtract an affordance the served document
   had is the one thing §1 forbids outright.

### 11.4 The ownership map

Who writes where. Keep it current; it is the answer to "can I compose these
two?" and the review that produced it had to reconstruct it by reading
sixteen files.

| Component | document/window listeners | Top-layer surface | Writes DOM outside its own subtree | window registry keys |
|---|---|---|---|---|
| narration | `document` keydown (Space), ref-counted across instances | FAB `popover="manual"` | — | `blocks-narration/coordination`, `…/id-sequence` |
| footnote-preview | `document` pointerover/out/focusin/keydown (Escape)/pointerdown; `window` scroll (capture)/resize; `astro:before-swap` | panel `popover="manual"`, appended to `<body>` | rewrites every `a[data-footnote-ref]` and `section[data-footnotes]` in the document | `blocks-footnote-preview/state` |
| lightbox | `window` resize (only while open) | `<dialog>.showModal()` | wraps the `<img>` of every `.blocks-figure[data-zoom]` in the document in a `<button>`; page-owned, first-wins, handed over on teardown | `blocks-lightbox/instances`, `…/id-sequence` |
| table-of-contents | `window` resize; `document` DOMContentLoaded (Escape is bound on itself, not on `document`) | — | sets `tabindex="-1"` on every heading it spies, anywhere in the document — which is why a neighbour must ask `tabIndex >= 0`, not `[tabindex]`; reveals `until-found`/`<details>` ancestors of a row's target; intercepts its own rows' navigation | — |
| tabs | — | — | — (reads whether its panels hold anything **in the tab order** live; owns a `MutationObserver` over its own subtree) | `blocks-tabs/id-sequence` |
| scroll-region *(prose-pre, prose-table, product-shelf, carousel filmstrip)* | — | — | — (removes the served `tabindex`/`role` on its own scroller, which other components read) | — |
| before-after | `window` pageshow (repaint after a bfcache restore) | — | — | `blocks-before-after/id-sequence` |
| playground | `window` message, matched on `event.source` against its own frame (a sandboxed frame is an opaque origin, so `event.origin` cannot be the test) | — | — | `blocks-playground/id-sequence` |
| carousel, subscribe, embed, video, and the rest | — | — | — | `blocks-<name>/id-sequence`, `blocks-subscribe/handlers` |

### 11.5 Verifying it

A per-component demo page cannot show any of this. Compose the awkward page
and put a keyboard through it: a code fence, a zoomable figure, a carousel and
a table-of-contents target **inside one tab set**, with a narration player and
a lightbox on the same page. Every composition defect the systems review found
surfaces on the first pass over that page.
