# DECISIONS

Append-only. Each entry records what was chosen, what was measured or verified,
and what later passes must not quietly undo. Read before changing configuration
or adding a dependency.

---

## 1. Positioning: the content layer, not app primitives (2026-08-10)

blocks is the accessible component kit for the **content/editorial layer** —
components that live inside rendered markdown/MDX: footnote previews, narration
players, image annotations, tabs, disclosures, figures, lightboxes, carousels.

Verified before choosing: Base UI 1.0 (Dec 2025) won React app primitives; Ark
UI/Zag owns multi-framework primitives; Bits UI owns Svelte; Kobalte owns
Solid. Nobody ships a cohesive accessible kit for editorial patterns — the
space is fragmented single-purpose libs, framework-locked doc-site built-ins
(Starlight, Fumadocs), and bespoke blog code. Footnote previews, prose image
annotations, and blog narration players have **zero** accessible open-source
incumbents.

Must not quietly undo: adding app-chrome components (buttons, selects, menus)
to the kit. If a component doesn't earn its place inside an article, it doesn't
belong here — recommend Base UI/Bits/Starwind instead.

## 2. Distribution: versioned npm core + shadcn-compatible registry (2026-08-10)

Hybrid: `@blocks-md/core` on npm (framework-neutral vanilla-TS behaviors + the
token/base stylesheets — versioned so **accessibility fixes actually reach
users**), with framework skins (Astro first) distributed as source through a
shadcn-CLI-3.0-compatible registry. Rationale: the registry model gives
ownership and tweakability (and free MCP presence via shadcn's official MCP
server, which serves any configured registry); pure copy-source is
self-defeating for an a11y kit because bug fixes never propagate — hence the
thin npm core underneath.

Must not quietly undo: moving behavior logic out of core into copied skin files.
Skins render served HTML and call core; fixes land in core.

## 3. Theming: --blocks-* tokens, cascade layers, light-dark() (2026-08-10)

All global tokens namespaced `--blocks-*`, declared on `:where(:root, .blocks)`
in `@layer blocks.tokens` (zero specificity: unlayered consumer CSS always
wins). Colors defined once via `light-dark()` with `color-scheme: light dark`
as the kit default; theme pinning = setting `color-scheme` on any ancestor.
This replaces the source site's `:root[data-theme]` triple-selector pattern,
which required duplicating theme logic in every file that themed third-party
output. Every color pair carries a measured WCAG contrast ratio in a comment,
for both themes; oklch gamut-mapped values record the lower of both mapping
methods. Styling hooks: `data-blocks-part` attributes on every themeable
element. Tailwind v4 support is an `@theme` mapping onto the same custom
properties — Tailwind is a consumption format, never the source.

Must not quietly undo: introducing a second theming mechanism, un-namespaced
tokens, hex/raw-duration values in component CSS, or specificity above
`:where()` in the tokens/base layers.

## 4. The progressive-enhancement invariant is non-negotiable (2026-08-10)

Served HTML is a complete, correct document; enhancement is gated on
`data-blocks-ready`; `[hidden]` restated at class specificity; print restores
the served state; every component ships a forced-colors block; reduced motion
resolves through tokens centrally (components never carry their own
reduced-motion queries). See docs/conventions.md §1 and §3. This invariant is
the kit's actual product — carried over from the source site where it held
under audit across every interactive component.

Must not quietly undo: any component whose no-JS state is a degraded state, or
CSS that hides content outside a `[data-blocks-ready]` gate.

## 5. Tooling (2026-08-10)

pnpm 10 workspaces; Node >= 24; TypeScript 5.9 strict with
`verbatimModuleSyntax`; Biome 2 for lint/format (its a11y lint rules on);
plain CSS with layers/light-dark()/oklch — no preprocessor, no CSS-in-JS;
Astro 7 for the playground app. Versioning via changesets and npm trusted
publishing with Sigstore provenance from the first release (configured before
first publish — trust is harder to retrofit than to start with).

## 6. Naming: npm scope @blocks-md, custom elements blocks-* (2026-08-10)

Domain in hand: blocks.md. npm scope `@blocks-md` chosen to match
(placeholder until the org is registered on npm — verify availability before
first publish; the code change if renamed is a find-replace in package.json
files and docs, so this is reversible). Custom elements are `blocks-<name>`.
Registry namespace for consumers: `@blocks`.

## 7. footnote-preview: names as text, no root element, guarded showPopover (2026-08-10)

Extraction decisions for the footnote-preview component, deviating from the
seth-future source where the kit contract demanded it:

- **References are renamed with visually hidden document text, not
  `aria-label`.** The source set `aria-label="Footnote 1"`; the kit inserts a
  hidden span instead (conventions §5 — text survives machine translation and
  composes into accessible names). The visible number is stored in
  `data-blocks-footnote-marker` *before* insertion because the span changes
  `textContent`. Prefix and suffix are separate strings so translators control
  word order.
- **The behavior is an init function with no root element and no custom
  element** — the component renders nothing, references live anywhere in the
  prose, and all input is document-delegated (the source's shape, kept per
  the extraction brief). Options are first-call-wins; state is window-keyed
  so duplicate bundles cannot double-bind.
- **`showPopover()` is guarded with `:popover-open`.** The source called it
  unconditionally, which per the HTML spec throws `InvalidStateError` when
  the panel is already showing — the state a pointer travelling
  panel → reference re-enters it in. Re-entry of the active reference is now
  a hold (cancel the close timer), not a re-open.
- **Scrolls originating inside the panel do not close it.** The source's
  capture-phase scroll listener caught the panel's own internal scroll
  (`overflow-y: auto` for notes taller than the panel), so a long note
  vanished at the first wheel tick over it. The kit exempts scroll events
  whose target is inside the panel; document/container scrolls still close
  it, because a fixed panel does not travel with its anchor.
- **The naming pass runs even without the Popover API** and that does not
  violate the "names only after the intercept" invariant (conventions §1):
  "Footnote 1" names what the link already is, not a behavior, so it cannot
  outlive one.
- **`assertFootnotes(body, file)` takes a display path**, not the source
  system's `(id, format)` pair — the kit cannot know a consumer's content
  layout, and the guard message must name a file the author can open.

Must not quietly undo: reverting to `aria-label`; removing the
`:popover-open` guard; making any of the served footnote styling depend on
the behavior's `data-blocks-part` stamps (CSS selects the pipeline's own
`data-footnote-*` attributes so the served state renders without JS).

## 8. tabs: until-found panels, kit-owned flow, forced-colors mark (2026-08-10)

Extraction decisions for the tabs component (`<blocks-tabs>`), deviating from
the seth-future source where the kit contract demanded it. The architecture is
otherwise verbatim: runtime-built tablist from panel headings, automatic
activation, single-writer `select()`, roving tabindex, wrap-around arrows,
Home/End, conditional panel tabindex, author ids preserved, print restore.

- **Hidden panels are `hidden="until-found"`, headings stay boolean `hidden`**
  (conventions §1; the source used boolean for both). A `beforematch` handler
  routes find-in-page reveals through `select()` — without focus movement — so
  the widget state agrees with what the browser revealed. Headings must NOT be
  until-found: their text lives on verbatim in the visible tabs, and revealing
  one would print the same word twice. The `[hidden]` class-specificity
  restatement therefore mirrors the UA pair exactly
  (`:not([hidden="until-found" i]) { display: none }` /
  `[hidden="until-found" i] { content-visibility: hidden }`), and the print
  restore also resets `content-visibility`. Verified in-browser: beforematch
  selects the tab, bubbling from the current panel is a no-op, non-supporting
  engines degrade to boolean hidden.
- **The forced-colors block paints the selected mark `SelectedItem`** (the
  source had no forced-colors block). WHCM keeps ButtonText/borders/outline
  for free but forces author backgrounds with only alpha kept, so the accent
  bar — one of the two selection cues, and the only one left once text colours
  collapse — would become Canvas-on-Canvas. Explicit system colours are exempt
  from forcing; no `forced-color-adjust: none` needed.
- **The source's `.prose` flow-spacing rules did not port**; the root instead
  carries `margin-block: var(--blocks-tabs-margin-block, --blocks-space-8)`.
  A kit cannot name the consumer's flow system, and collapsing block margins
  mean a consumer flow gap wins anyway. Panel-internal rhythm ported onto a
  component-local `--blocks-tabs-flow` knob.
- **The runtime's id sequence is window-keyed** (`windowRegistry`, conventions
  §5) rather than module-scoped; `onPageLoad` is deliberately unused because
  `connectedCallback` IS the router-swap re-init mechanism — that argument is
  the source's own and is recorded in the behavior header.
- **The strings surface is empty by construction** and documented as such:
  every string in the upgraded widget (tab names, tablist name) is the
  document's own text, so conventions §6 is satisfied by containing no
  strings, not by an empty options bag pretending to be one.
- **`assertTabsSource(body, file, format)` takes a display path** like
  footnote-preview's guard (entry 7), and its exec-loops became `matchAll`
  (spec-guaranteed zero-width advance; no assignment-in-condition for Biome).

Must not quietly undo: switching panels back to boolean `hidden` (or headings
to until-found); removing the `SelectedItem` rule; giving `.blocks-tabs__panel`
a `display` declaration anywhere (the restatement note in tabs.css explains
why that shows every panel forever); emitting a build-time tablist.

## 9. core sideEffects must name side-effectful behaviors (2026-08-10)

Found while standing up the playground: the tabs pages built with **no script
at all**. `@blocks-md/core` declared `"sideEffects": ["**/*.css"]`, which
tells the bundler every non-CSS module is pure — so Rollup dropped the bare
`import "@blocks-md/core/behaviors/tabs"` (a module whose entire point is the
`customElements.define` side effect at import time), the emptied component
script was eliminated, and every `<blocks-tabs>` shipped served-only. No
error anywhere; the served document is complete by design (entry 4), so the
page even looked intentional. Fixed by listing the behavior explicitly:
`"sideEffects": ["**/*.css", "./src/behaviors/tabs.ts"]`.

The rule this leaves behind: a behavior consumed by bare import for its
import-time effect (custom element registration) MUST appear in `sideEffects`;
a behavior consumed by calling its export (footnote-preview's `init` shape)
must NOT, so unused code still tree-shakes. Verify by grepping the playground
build: `dist/tabs/index.html` must reference a module script.

Must not quietly undo: collapsing `sideEffects` back to the CSS glob alone,
or adding a new custom-element behavior without extending the list.
