---
name: core
title: "@blocks-md/core"
description: The versioned foundation under every blocks component — the --blocks-* design tokens in cascade layers, a minimal base layer, and framework-neutral vanilla-TS behaviors that enhance served HTML in place. Every registry item declares it as its one dependency, so accessibility fixes ship as a normal npm update rather than a re-copied component.
category: package
a11y_summary: The focus ring, the visually-hidden utility, the reduced-motion collapse and the light-dark() contrast pairs all live here once, measured, so a component cannot get them wrong; behaviors render nothing at import time and gate every enhancement on data-blocks-ready, which they set only when the behavior is provably attached — so a reader whose script never arrives keeps the complete served document.
---

# @blocks-md/core

The npm half of the kit's distribution. Component **skins** are installed as
source you own (the registry, below); everything a skin should not have to
re-decide lives here and arrives as a versioned dependency:

```
src/styles/blocks.css    single import: layer order + tokens + base
src/styles/tokens.css    every --blocks-* token, @layer blocks.tokens
src/styles/base.css      focus ring, resets, utilities, @layer blocks.base
dist/behaviors/*.js      behaviors, compiled to ESM, with *.d.ts beside them
```

The stylesheets ship as authored — CSS needs no build, and a token file you
can open and read in `node_modules` is worth keeping. The behaviors are
written in TypeScript under `src/` and compiled by `pnpm --filter
@blocks-md/core build`; `src/` ships too, so the declaration and source maps
resolve to real source in an editor.

**Why the split.** A copied component stops receiving fixes the moment it is
copied. An accessibility defect in a roving tab order, a scroll region's tab
stop, or a live region's timing is exactly the kind of thing found later, by
somebody running a screen reader — so it must be fixable in one place, for
everyone, without asking 26 consumers to re-copy a directory. The rule the
kit works to (conventions §7): **a11y fixes land in core.** Skins render the
served HTML and import the behavior; they hold no interaction logic of their
own.

**What it is not.** Core renders nothing, registers no page-level CSS, and
ships no component styles — component stylesheets travel with the skin, in
`@layer blocks.components`. It also has no root import: there is no
`import … from "@blocks-md/core"`, only the four paths below.

## Install

```bash
pnpm add @blocks-md/core
```

Load the stylesheet **once per site**, before any component CSS — usually in
the root layout:

```astro
---
import "@blocks-md/core/styles/blocks.css";
---
```

or, from a global stylesheet:

```css
@import "@blocks-md/core/styles/blocks.css";
```

Its first rule is the cascade contract (`@layer blocks.tokens, blocks.base,
blocks.components;`). Loading it late, or per component, or not at all,
leaves component sheets in an undeclared layer order: the HTML stays correct
and the component stays legible on its inline fallbacks, but the kit's
styling and its focus ring are gone.

### The exports map

The package exports exactly these paths:

| Path | What it is |
| --- | --- |
| `@blocks-md/core/styles/blocks.css` | Single stylesheet entry: layer order + tokens + base. Import this one. |
| `@blocks-md/core/styles/tokens.css` | Tokens only (`@layer blocks.tokens`) — for pipelines that assemble their own entry. |
| `@blocks-md/core/styles/base.css` | Base only (`@layer blocks.base`) — same. |
| `@blocks-md/core/behaviors/*` | One ESM module per interactive component, plus `shared` and `scroll-region`. |

## Installing components from the registry

The behaviors above are only half of a component; the other half is the skin
— `Component.astro`, `component.css`, `guards.ts` — which you install as
**source**, through the shadcn CLI's registry mechanism.

**Status, stated plainly: the `@blocks` namespace is not hosted yet.** The
command every component doc prints —

```bash
npx shadcn@latest add @blocks/<name>
```

— resolves a namespaced item by looking up `@blocks` in the **consumer's**
`components.json`, fetching one JSON document per item, and writing the files
out of it. This repository carries the registry index (`registry/registry.json`)
and one item document per component (`registry/items/<name>.json`), but those
items reference their files by repository path rather than carrying the file
contents a served item inlines, and nothing yet publishes them at a URL. So
until the registry is served — from `blocks.md`, alongside the docs site —
that command cannot resolve, and **every component doc's manual path is the
one that works today**: copy `registry/src/astro/<name>/` out of the
repository into `src/components/blocks/<name>/`, keeping the files siblings,
and `pnpm add @blocks-md/core`.

Until then the repository *is* the distribution, which is the same convention
llms.txt uses for the docs: every file is readable at
`https://raw.githubusercontent.com/sethcottle/blocks/main/registry/src/astro/<name>/…`,
and the item document describing a component — its files, its dependency, and
the agent-facing install notes — is at
`.../main/registry/items/<name>.json`. An agent installing a component today
fetches those; it does not resolve `@blocks/<name>`.

When the registry does ship, the one-time consumer setup is a `registries`
entry in `components.json`:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "registries": {
    "@blocks": "https://blocks.md/r/{name}.json"
  }
}
```

with `{name}` substituted per item, after which `npx shadcn@latest add
@blocks/figure` installs the figure skin and resolves `@blocks-md/core` as a
normal npm dependency. Two things are worth knowing before then:

- **No item declares `registryDependencies`, on purpose.** Every installed
  component stands alone: it never pulls a second item in behind your back,
  and the small helpers that recur across skins (`fail()`, `displayHost()`,
  the strings merges) are duplicated deliberately so a copied component owns
  every line of its own enforcement. Where two components are designed for
  each other — a shelf and its cards, the figure/gallery/lightbox trio — the
  coupling is a documented contract rather than an import, and each item's
  `docs` field says so.
- **`dependencies` is `["@blocks-md/core"]` in all 26.** That is this
  package, and it is what makes the copied source a thin skin rather than a
  fork.

**What shipping it takes**, so the gap is a task rather than a mystery: a
build step that emits one document per item with each file's contents
inlined; a host serving those documents at a stable URL template (the
registry index already names `https://blocks.md` as its homepage); and that
template written into this section, so the `components.json` snippet above
stops being a forward-looking example. Until all three exist, the command is
printed in the docs as the eventual shape — never as something that works
today. `scripts/check-distribution.mjs` refuses any component doc that prints
the command without linking here.

## The layer and token model

```css
@layer blocks.tokens, blocks.base, blocks.components;
```

Declared once, first, in `blocks.css`. Everything the kit ships lives inside
those three layers, and every selector in the tokens and base layers is
zero-specificity (`:where()`). The consequence is the whole theming story:
**any unlayered rule you write beats all of it**, at any specificity, without
`!important` and without a fight.

- **Tokens** are namespaced `--blocks-*` and declared on
  `:where(:root, .blocks)`. The `.blocks` scope exists for pages that mount
  the kit inside a root they do not own (a CMS shell, a doc frame).
- **Colours are declared once with `light-dark()`**, and the kit default is
  `color-scheme: light dark` — respect the OS. Pin a theme by setting
  `color-scheme: light` / `dark` on any ancestor; that is the kit's own theme
  switch, and it takes a `[data-theme]` attribute or a user toggle directly.
  There are no `:root[data-theme]` triple-selector patterns anywhere in the
  kit, and none may be added.
- **The colour defaults are shadcn/ui's, and every colour with a counterpart
  there is bridged to the consumer's variable** (DECISIONS #20):
  `--blocks-bg-ground: var(--background, light-dark(#ffffff, #0a0a0a))`. On a
  page that defines the shadcn variables the kit paints the consumer's
  palette; on a page that does not it paints the measured default out of the
  fallback. Opting one token out is a single declaration — redeclare the
  `--blocks-*` token with a plain `light-dark()`, because a token the consumer
  sets is not a `var()` lookup at all.
- **`--blocks-focus` is the one colour that does not bridge its counterpart.**
  shadcn's light `--ring` measures 2.58:1 on their own `--background` (2.37:1
  on the hover plane), under the 3:1 WCAG 1.4.11 asks of a focus indicator, so
  inheriting it would inherit a failure. The kit's default is measured and
  compliant in both themes; a consumer who has checked their own ring opts in
  with `--blocks-focus: var(--ring)`.
- **A Tailwind v4 setup needs two more lines, and needs them anyway.**
  Tailwind toggles a `.dark` *class*, and a class cannot move `color-scheme`,
  so with the bridge live the bridged tokens follow the class while everything
  that follows `color-scheme` does not: the unbridged `--blocks-*` tokens
  (`--blocks-ink-2`, `--blocks-ink-dim`, `--blocks-rule-strong`, the leaders,
  the selection pair, the focus ring) and every UA control — form controls,
  scrollbars, spellcheck underlines, the caret.

  ```css
  :root { color-scheme: light }
  .dark  { color-scheme: dark }
  ```

  Without them, on a light OS switched to dark: `--blocks-bg-ground` computes
  `rgb(10, 10, 10)` and `--blocks-focus` computes `rgb(10, 10, 10)` — a focus
  ring at 1:1 on its own background, invisible. That is measured in the built
  playground, not predicted, and it is why the reconciliation is required of
  any doc showing a Tailwind setup (conventions §2).
- **Every colour pair carries a measured WCAG contrast ratio in a comment**,
  computed with the relative-luminance formula for both themes, never
  estimated. **A recorded ratio describes the fallback** — the value the kit
  ships and the only one it can measure; a consumer who redefines
  `--foreground` owns the ratio that results. Override a pair and you own
  re-measuring it; the comment format in `tokens.css` shows what to record,
  including the two-gamut rule for oklch-derived values (the lower of the spec
  chroma-reduction map and the per-channel clamp). `@blocks-md/specimens`
  recomputes every ratio in this file as a test suite.
- **Reduced motion collapses centrally.** Under
  `prefers-reduced-motion: reduce`, `tokens.css` zeroes every `--blocks-dur-*`,
  turns every easing into `steps(1, end)`, and sets `--blocks-motion-scale: 0`.
  Components compose motion from those tokens and never write their own
  `prefers-reduced-motion` query (conventions §3) — which is why the
  preference reaches a component the kit's authors never saw.
- **Fonts are two-tier.** Components ask for a role (`--blocks-font-text`);
  you supply a face through the matching hook
  (`--blocks-font-text-face`) from whatever font pipeline you run. The kit
  never names a webfont, and each role falls through to a system stack until
  a hook is set — so there is no swap and no layout shift to configure.
- **Partial adoption is a supported state, not an accident.** Load-bearing
  declarations carry an inline fallback at the consumption site
  (`color: var(--blocks-ink, CanvasText)`), so a skin copied through the
  registry before `blocks.css` is wired renders legibly rather than
  collapsing. That state is not the kit — it is the floor under it.

### The base layer

`base.css` ships exactly the primitives components rely on and nothing
page-level: `box-sizing`, the media and list resets, `font: inherit` on form
controls, the focus ring on `:focus-visible` — a 2px `--blocks-focus`
outline at a 2px offset, over a `--blocks-bg-ground` halo, with
`CanvasText`/`Canvas` fallbacks so partial adoption can never cost the ring —
and the two utilities components name in their markup —
`.blocks-visually-hidden` and `.blocks-tabular`. It sets no body typography,
no heading scale and no link policy: the consuming document owns its own
prose.

`.blocks-visually-hidden` is load-bearing rather than cosmetic. The kit names
controls with visually hidden **document text** referenced by
`aria-labelledby`, not with `aria-label`, because document text survives
machine translation and composes into accessible names (conventions §5). A
project that deletes those spans as "empty-looking markup", or that overrides
the class, silently un-names controls across every component.

## Behaviors

One module per interactive component, framework-neutral vanilla TS, ESM only,
strict, no framework imports, no DOM work at import time beyond registering a
custom element.

### The registration contract

There are exactly two shapes, and which one a module is decides how you
import it — and whether it may be tree-shaken.

**Custom elements** (the majority). Importing the module defines the element;
the element enhances itself from `connectedCallback`. The define is guarded
(`if (!customElements.get(TAG))`), so a page carrying two copies of core — a
site bundle plus an island bundle, or two majors during a migration — does
not throw on the second registration.

```ts
// bare import: the customElements.define IS the point
import "@blocks-md/core/behaviors/tabs";
```

| Module | Element(s) |
| --- | --- |
| `behaviors/annotated-image` | `<blocks-annotated-image>` |
| `behaviors/before-after` | `<blocks-before-after>` |
| `behaviors/carousel` | `<blocks-carousel>` |
| `behaviors/embed` | `<blocks-embed>` |
| `behaviors/lightbox` | `<blocks-lightbox>` |
| `behaviors/narration` | `<blocks-narration>` |
| `behaviors/playground` | `<blocks-playground>` |
| `behaviors/product-shelf` | `<blocks-product-shelf>` |
| `behaviors/prose` | `<blocks-prose-table>`, `<blocks-prose-pre>` |
| `behaviors/subscribe` | `<blocks-subscribe>` |
| `behaviors/table-of-contents` | `<blocks-table-of-contents>` |
| `behaviors/tabs` | `<blocks-tabs>` |
| `behaviors/video` | `<blocks-video>` |

**Init functions.** One default export you call once per page, with options
(including every UI string) on the first call:

```ts
import footnotePreview from "@blocks-md/core/behaviors/footnote-preview";
footnotePreview({ strings: { referencePrefix: "Fußnote " } });
```

`behaviors/footnote-preview` is the only one today. Two further modules are
neither shape and are not imported by consumers directly:
`behaviors/scroll-region` (the base class prose and product-shelf extend, and
the one home of the kit's overflow arithmetic) and `behaviors/shared` (the
three helpers below).

**`sideEffects` is part of this contract, not packaging trivia.** A module
consumed by bare import for its registration side effect MUST be named in the
package's `sideEffects` array; a module consumed by calling its export must
NOT be, so unused code still tree-shakes. The array names exactly the 13
element-registering behaviors and omits exactly the three that register
nothing — and it names them as `./dist/behaviors/<name>.js`, the file the
bundler actually resolves, not the source it was compiled from (DECISIONS
#28). Getting this wrong fails **silently**: a bundler told the module is
pure drops the bare import, the component script is eliminated, and every
instance ships served-only — no error anywhere, and because the served
document is complete by design, the page even looks intentional. That is a
recorded decision (DECISIONS #9) with a verification step: after a build,
grep the output HTML for the module script.

### The ready gate

Component CSS may hide, move or restyle **only** under `[data-blocks-ready]`,
and the runtime sets that attribute on the component root when — and only
when — behavior is provably attached (conventions §1.2). Three rules follow,
and they are the reason a blocks page is correct with JavaScript off:

1. **Nothing is served in the enhanced state.** No tablist markup, no
   `hidden` on content a script would reveal, no popover wiring. A tab set is
   served as a run of headed sections; a disclosure is a native `<details>`;
   an embed facade is a real link to the real destination.
2. **Names are rewritten only after the intercept exists.** A control whose
   accessible name promises an interaction that has not been wired yet is
   worse than no enhancement — so, for example, video's described-version
   link is served as a link that navigates, and is renamed to "Switch to…"
   only once the swap is attached.
3. **A behavior that cannot do its job refuses to mark the root ready**, and
   the served document stands. Bail-out is a first-class outcome, not an
   error path.

Never set `data-blocks-ready` in markup, and never pre-render the enhanced
state "to avoid the flash". The brief flash of complete content is the
design; shipping the enhanced state from the server hides content from every
reader whose JavaScript failed.

### Shared helpers

`behaviors/shared` exports three things, and each exists because the naive
version of it is a bug the kit has already had:

| Export | Contract |
| --- | --- |
| `prefersReducedMotion()` | A **live** `matchMedia` read, never a cached boolean: the preference changes mid-session (OS setting, battery saver). It is also why behaviors never await `transitionend` — under reduced motion the duration token is `0s`, the transition never runs, and the event never fires. Off-DOM it returns `false`. |
| `windowRegistry<K, V>(key)` | A named `Map` keyed on `window` through `Symbol.for`, so every copy of core in the page resolves the same registry. Module-scoped state would let two bundles each believe they were first and double-attach. Keys are namespaced (`"blocks-tabs/instances"`). Off-DOM it returns a throwaway `Map`. |
| `onPageLoad(fn)` | Runs `fn` now (deferred to `DOMContentLoaded` when the module executed before parsing finished) and again on every `astro:page-load`, so init-function behaviors survive a client-side router's body swap. Returns a disposer. |

Never read a CSS token from JavaScript. `--blocks-motion-scale` describes how
CSS composes motion; it is not a data channel, and reading it couples the
runtime to a stylesheet that may not have loaded.

### Strings

No behavior hardcodes a human-readable string (conventions §6). Every
announcement, fallback label and key hint is an overridable entry in a single
`strings` object per component with an English default, reachable three ways
from a skin: the `strings` prop, a `strings` JSON attribute on the element,
and the element property. Layers merge, with the author's on top. Each
component doc prints its full strings surface so a translator can override
everything without reading the source.

## Consuming from a skin

A skin is thin by construction:

```astro
---
/* Component.astro */
import { assertSomething } from "./guards";
import "./component.css";

const { label } = Astro.props;
assertSomething("Component", label);
---

<blocks-component class="blocks-component" data-blocks-part="component">
  <!-- the complete served document -->
</blocks-component>

<script>
  import "@blocks-md/core/behaviors/component";
</script>
```

Rules of the boundary:

- **Interaction logic goes in core, guards go in the skin.** A guard reads
  props (or hand-written markup) at build time and refuses; a behavior reads
  the DOM at runtime and enhances. They never swap jobs.
- **Component CSS lives with the skin**, inside
  `@layer blocks.components { … }`, and consumes tokens only — no hex, no raw
  durations, no font stacks.
- **Every themeable element carries `data-blocks-part="<component>-<part>"`.**
  That attribute, not the internal class name, is the public styling hook.
- **Behaviors are imported, never re-implemented.** A skin that hand-rolls a
  roving tab order is a skin that stops receiving accessibility fixes.

## Accessibility

What this package guarantees, so that no component has to get it right on its
own:

- **The focus ring exists and is never suppressed.** It ships in `base.css`
  on `:focus-visible`; components may adjust `outline-offset` only. A
  consumer `outline: none` reset over kit components breaks every keyboard
  reader on the page, and nothing in the kit can defend against it —
  it is the first line in the consumer-facing non-negotiables shipped in
  the package's own `AGENTS.md`.
- **Meaning is document text.** `.blocks-visually-hidden` is the mechanism;
  `aria-label` is the thing it exists to avoid.
- **Reduced motion is honoured once, centrally**, including for components
  that never think about it.
- **Every colour pair is measured**, both themes, with the number in the
  file.
- **Enhancement is subtractive where the platform already works.** The kit's
  scroll regions ship their tab stop and their `role="group"` in the served
  HTML and the runtime **removes** them when there is nothing to scroll —
  never the reverse, because the reverse ships a WCAG 2.1.1 failure to every
  reader the runtime never reaches (DECISIONS #16).

**Support matrix** (do not claim support until a human has verified the named
pairing — see AGENTS.md). Core ships no component of its own, so this matrix
covers the primitives above (focus ring, visually-hidden utility, the
reduced-motion collapse):

| AT / Browser | Status |
| --- | --- |
| NVDA / Firefox | not yet verified |
| JAWS / Chrome | not yet verified |
| VoiceOver / Safari | not yet verified |
| TalkBack / Chrome (Android) | not yet verified |

## Anti-patterns

- **Do not import `blocks.css` per component.** It carries the `@layer`
  statement; importing it repeatedly is harmless but importing it *late* —
  after a component stylesheet — leaves the layer order undeclared, and the
  kit's own rules then land in an order nobody chose.
- **Do not fight the kit with `!important` or specificity.** Everything the
  kit ships is layered; an unlayered rule of yours already wins. If a rule of
  yours is losing, it is inside a layer.
- **Do not add a `prefers-reduced-motion` override of the kit's duration
  tokens.** The collapse is central; a second one competes with it, and a
  component that composes from the tokens is already covered.
- **Do not add a custom-element behavior without adding it to
  `sideEffects`.** The failure is silent and looks like "the component ships
  no script" (DECISIONS #9).
- **Do not set `data-blocks-ready` in markup**, and do not pre-render the
  enhanced state. Both hide content from readers whose script never arrives.
- **Do not read `--blocks-*` custom properties from JavaScript.** Query the
  medium (`matchMedia`) or the DOM, not the stylesheet.
- **Do not fork a behavior.** A local patch stops receiving the fixes this
  package exists to deliver; upstream it instead.

## Known limitations

- **The `@blocks` registry namespace is not hosted yet** — see *Installing
  components from the registry* above. Until it is, components are installed
  by copying source.
- **Nothing is published yet.** The build exists and the behaviors subpath
  resolves to emitted `.js` and `.d.ts` (DECISIONS #28 — the three stylesheet
  subpaths still resolve into `src/`, which is why `files` ships both), but no
  version has been cut: the release workflow is manual-only until the
  `@blocks-md` npm org is registered and a trusted publisher configured.
- **There is no root import.** `@blocks-md/core` on its own resolves
  nothing — use the four documented paths.
- **Behaviors assume the served markup the kit's skins (or
  `@blocks-md/rehype`) emit.** They read structure and `data-` attributes
  rather than building their own; markup that lost a part is a bail-out, not
  a repair.
