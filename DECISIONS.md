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

## 10. narration: vanilla port over a served-working native player (2026-08-10)

The flagship. The seth-future AudioPlayer (~1,650 lines of Svelte 5 runes,
the site's only hydrated island) was ported to a kit-native vanilla-TS custom
element, `<blocks-narration>` (packages/core/src/behaviors/narration.ts +
registry/src/astro/narration/), not compiled from Svelte and not shadow DOM:

- **Why vanilla, not the Svelte custom-element compile the audit floated:**
  the kit contract (conventions §7) is framework-neutral behaviors in core so
  a11y fixes ship as versioned npm updates to every skin; a compiled Svelte
  element would put a framework runtime inside core and keep the logic in a
  dialect the other planned skins cannot share. The state machine already
  hung entirely off HTMLAudioElement events, so the port loses nothing the
  events did not already own.
- **Why light DOM, not shadow:** the served substrate must be author-visible
  HTML (guards read it, themers select it, `data-blocks-part` stamps it), the
  kit's layered stylesheets must reach every part without piercing, and the
  moved served head keeps its place in the document's translation/find-in-
  page surface. Shadow DOM would buy encapsulation the token contract
  explicitly does not want.
- **The architecture inversion (the port's one deliberate divergence):** the
  source SSR'd inert controls that waited for hydration; the kit serves a
  WORKING `<audio controls preload="metadata">` under a visible title with a
  fallback link inside, and the behavior builds the rich UI around that SAME
  node, removing `controls` only after every replacement control is wired,
  then setting `data-blocks-ready` (conventions §1). disconnectedCallback
  restores the served arrangement wholesale (controls back, built nodes out,
  moved head returned), so router swaps pass through served-complete.
- **Ported verbatim** (the crown-jewel disciplines): playing-as-intent vs
  sounding-as-fact with waiting always DERIVED and revealed only after
  400ms; the single polite live region with focus suppression, sound-gated
  "Playing" under aria-busy, silent yielding between rival players, and
  "Narration ended" replacing "Paused"; spoken-word aria-valuetext patched
  only on whole-second changes; the space shortcut (armed by first play, one
  window-registry-owned document listener, composedPath veto, describedby
  hint); the intent-gated FAB (started AND boundingClientRect.top < 0 —
  scrolled out the TOP, not merely off-screen) as popover="manual" with a
  fixed fallback and stays-while-focused; CSSOM-piped progress; failure
  latch + in-place retry + auto-recovery on canplay; syncFromElement.
- **Added over the source** (the audit's gap list): a labelled close button
  and in-FAB Escape dismissal (hidden until the next explicit play; the
  source's manual popover was undismissable — a low-vision zoom user could
  not get rid of it), a 15s skip-back on the FAB, opt-in Media Session
  metadata/handlers (default-on when the API exists — title always, artwork
  by attribute), opt-in localStorage position persistence (`persist`
  attribute; restore only when saved < duration − 5s; cleared on ended;
  every storage touch wrapped for private-mode throws), a configurable
  `speeds` surface **defaulting to [0.75, 1, 1.5, 2]** so sub-1x is
  reachable without configuration (processing-disability listeners; the
  source's floor was 1x), a full strings surface with zero baked vendor text
  (badge and attribution became optional served-HTML props — the hardcoded
  "AI narrated" badge and ElevenLabs link did not port), and the visually
  hidden transcript-relationship line (WCAG 1.2.1).
- **The meter's reduced-motion landmines were dissolved, not ported:** the
  kit bans component reduced-motion queries and raw durations, so every
  loop composes its timing from `--blocks-narration-meter-beat` (defaulting
  to `--blocks-dur-slower`) via calc multipliers. tokens.css collapses the
  beat to 0s, a zero iteration duration makes the active duration zero even
  × infinite (Web Animations timing model), the loops contribute nothing,
  and each state's static declarations — designed to stay legible
  motionless — show through. The source's two documented specificity traps
  (the waiting-state source-order tie, the `:nth-child(n)` patch) ceased to
  exist: without Svelte's scoping class the waiting rule wins by plain
  specificity, (0,2,2) over (0,2,1), recorded in narration.css.
- Contrast ratios were re-measured against kit tokens (they match the
  source palette) plus two new derivations recorded in narration.css:
  ink-on-accent 2.16:1/2.07:1 (why the scrubber thumb carries a raised-
  plane ring) and the disabled pair 3.47:1/3.29:1 (exempt, recorded).

Must not quietly undo: the FAB's intent gate (started AND exited-top — an
appear-on-scroll-alone "simplification" reverts the innovation); the
announcement discipline (any new announcement must clear the same bar:
inaudible to the reader, true at the moment it is spoken); the
sounding/playing split (hanging the meter or "Playing" back on intent
re-creates the silent-animation bug the source fixed); sub-1x in the default
speeds; removing `controls` before the replacement UI is wired (or at all in
served markup); the FAB's dismissability; and the served-restore in
disconnectedCallback that makes re-enhancement after router moves possible.

## 11. narration: hardenings from the adversarial review pass (2026-08-10)

Fixes applied after three independent reviews of the narration port, each
recorded here so a later pass reads them as decisions, not accidents:

- **The `speeds` build guard now fails three more shapes**: no value at or
  below 1 (sub-1x is the accessibility half of the feature — conventions §8
  makes that a build error, not doc advice), duplicate values (the cycle
  advances by `indexOf`, so a duplicate traps it at its first twin and
  everything after becomes unreachable), and values outside [0.0625, 16]
  (the playbackRate range engines support; the HTML spec permits a
  NotSupportedError beyond it, and Chromium throws — a guard-passing value
  must never produce a control that throws on click). The runtime's
  parseSpeeds mirrors the bounds forgivingly (defaults + console note) and
  dedupes; cycleSpeed wraps the assignment as belt-and-braces.
- **The meter beat carries NO raw-duration fallback**
  (`var(--blocks-dur-slower)`, nothing else): a 560ms literal would satisfy
  partial adoption by animating five infinite loops at full speed for
  reduced-motion users whenever tokens.css is absent. Without tokens the
  animation shorthand is guaranteed-invalid and the meter degrades to its
  static frames, which were designed to stay legible — the safer failure.
- **The forced-colors scrub rail opts out of forcing**
  (`forced-color-adjust: none`): forcing neutralises non-url()
  background-image to `none` regardless of the colours inside it, so the
  restated CanvasText gradient never painted and WHCM lost the scrubber's
  track entirely. CanvasText still resolves against the forced palette, so
  the opt-out surrenders nothing; the hover/focus rail variants are
  restated in the same block so the affordance cannot leak author colours.
- **The FAB is never hidden out from under keyboard focus**: update() walks
  focus out (preventScroll) whenever the mini closes while containing
  document.activeElement — the failure latch was the one path that hid it
  focus-blind, dropping a keyboard user to <body> exactly as the failure
  note appeared off-screen. Target: the inline play button, except on the
  failure path, where that button is disabled (unfocusable) by the same
  pass — there the retry button takes focus, which is also the action the
  failure asks for.
- **The mini play button keeps the source's `title` tooltip** (the
  narration's title): on a multi-player page it is the only channel a
  sighted pointer user has for which narration the FAB drives. Supplemental
  to the hidden-span accessible name, never a substitute — this is not the
  root-element `title` the doc's anti-pattern forbids.
- **Seeking to 0:00 clears a persisted position** instead of silently
  preserving the previous save: parking at the start is a deliberate reset,
  and restoring the abandoned position next visit overrides the reader.
- **String layers merge through one exported helper**
  (`mergeNarrationStrings`), used by both the behaviour and the Astro skin:
  a plain spread lets an explicit-undefined entry (legal under
  Partial<NarrationStrings>) clobber a default and render the served
  fallback link with no text.

Must not quietly undo: any of the three speeds guard rules; re-adding a
duration literal to the meter beat; removing the rail's forced-color-adjust
opt-out; hiding the mini while it holds focus; reverting the skin to a
spread merge.

## 12. narration skin: `persist` is presence-gated — omit it when false (2026-08-10)

Found while integrating the narration demo page: the built playground HTML
carried `persist="false"` on every player that had NOT opted in. The
behavior reads `hasAttribute("persist")` — correctly, per HTML
boolean-attribute semantics (`hidden="false"` hides) and the doc's "opt-in
via the `persist` attribute", which is also how the hand-written form opts
in (`<blocks-narration persist>`). But Astro omits `false` only for
attributes on its known-HTML-boolean list, and `persist` is custom, so the
skin's `persist={persist}` serialized the string "false" and silently
opted every skin-rendered player into position persistence. The skin now
renders `persist={persist ? true : undefined}`: the attribute exists
exactly when the prop is true. Verified in the rebuilt playground: the
attribute appears on the one opted-in hero and on no other instance.

Must not quietly undo: reverting the ternary to `persist={persist}` (it
reads cleaner and reintroduces the bug byte-for-byte), or "fixing" this in
the behavior by parsing the attribute's value instead — a
`persist="false"`-means-off rule would fork the platform's boolean
attribute contract that the hand-written path and the rest of the kit rely
on.

## 13. Wave 1 extraction decisions (2026-08-10)

Consolidated record for the four components extracted in wave 1 — outcome,
before-after, annotated-image, playground. Full rationale lives in each
component's doc and behavior header; this entry records what a later pass
must treat as chosen, not accidental.

- **outcome: one `<p>`, one sentence, and the basis is mandatory.** The whole
  block is a single paragraph with real punctuation as document text — value,
  label, then basis, joined by a comma and closed with a full stop — so
  assistive technology reads one claim with sentence prosody, never a big
  number and an orphaned caption. Hierarchy is painted on by CSS only; DOM
  order never changes. `basis` is required and build-guarded (an unqualified
  stat refuses to build), there is no tone/direction variant (direction lives
  in words — "fewer", "faster" — per WCAG 1.4.1), and there is no behavior
  module: the component is zero-JS by design, like callout.
- **before-after: the divider is a real `<input type="range">`,** stretched
  invisibly over the picture — the load-bearing absence is that the behavior
  contains no pointer or key handling at all; arrows, Home/End, touch drag,
  labeling, focus ring, and value announcement are the platform's. The
  runtime has three jobs only: reveal the served-`[hidden]` control, publish
  the value as one unitless custom property (clip, divider, and badge fade
  all derive from it in the same frame — no transition, at any motion
  setting, because an eased divider lags the finger and the position IS
  state), and keep aria-valuetext/readout in step. The split is spoken as
  named shares via whole grammar templates ("62% After, 38% Before"; "Before
  only" at the ends), server-rendered so the first announcement is never a
  bare number, with state names RE-READ from the badge text on every paint so
  in-browser machine translation propagates. `orientation="vertical"` is the
  platform again: `writing-mode: vertical-lr` on the range makes it a real
  vertical slider; the behavior only mirrors `aria-orientation`.
- **annotated-image: the list is the content, the discs are an index into
  it.** Annotations are a real `<ol>` in reading order; markers are fragment
  links to `tabindex="-1"` notes, so scroll + focus + `:target` highlight all
  work with zero JavaScript. The naming contract: marker names are short
  served hidden-text ("Annotation 3" — name by value) and the note is the
  marker's description by reference (`aria-describedby`), which frees note
  bodies to carry code, emphasis, and working links because nothing flattens
  them into a name. The runtime adds only the reverse coupling (note
  lights marker and vice versa; one STICKY highlight, because the point of
  lighting a marker is to look away at the picture), history-preserving
  forward clicks (preventDefault + manual focus; modified clicks left to the
  browser), and a touch story (note tap toggles, marker tap navigates). It
  has no strings object and no window registry — both verified properties:
  every string is served document text, and no ids or document listeners
  exist to double-bind.
- **playground: the sandbox is the contract.** `sandboxFor()` is the only
  writer of the frame's sandbox attribute — at build and rewritten on every
  runtime render — and it can never emit `allow-same-origin` (srcdoc inherits
  the parent origin; that token would hand demo code the parent realm), with
  a `default-src 'none'` CSP inside the frame document as the independent
  second seal. The served figure is complete without JavaScript because
  `srcdoc` renders scriptlessly. The Tab keyboard trap (WCAG 2.1.2) is solved
  by layering: Tab always moves focus until an opt-in "Tab indents code"
  checkbox — placed BEFORE the fields — enables indentation, Escape opts back
  out, and the rule is visible describedby text. Announcements are split by
  interruption-worthiness: polite `role="status"` for self-inflicted
  confirmations, one assertive `role="alert"` reserved for runtime errors
  relayed from the frame (the reader's own keystroke killed a demo with no
  visible console), toned by two non-color channels ("Error:" prefix + rail).
  The `scripts` attribute is presence-gated like `persist` (entry 12);
  MDX/Astro only — no hand-written `.md` form, because `srcdoc` escaping is a
  machine's job and dropping the served preview would gut the no-JS state.
  The language picker deliberately re-implements APG tabs instead of reusing
  behaviors/tabs (four recorded collisions in the doc).
- **Mechanical follow-through:** all three new behaviors register custom
  elements at import time, so all three are listed in core's `sideEffects`
  (entry 9's rule); outcome ships no behavior and correctly is not.
  registry.json remains the items/*.json files minus `$schema`, alphabetical.
  The playground app's demo assets are hand-authored SVGs with literal
  colors, which is allowed because they are pictured CONTENT, not kit CSS —
  each says so in a comment.

Must not quietly undo: making `basis` optional or adding a color-coded
direction variant to outcome; replacing before-after's range with pointer
handlers, animating/easing its divider, or snapshotting badge text at
connect time; flattening annotated-image notes into marker names or
`aria-label`s, or making its highlight clear on pointer-leave; adding
`allow-same-origin` to the playground sandbox under any justification,
moving the indentation checkbox after the fields, making Tab indent by
default, or re-routing frame errors into the polite channel; removing any of
the three new behaviors from core's `sideEffects`.

## 14. Wave 2 media decisions (2026-08-10)

Consolidated record for the six media components extracted in wave 2 —
figure, gallery, lightbox, carousel, video, embed. Full rationale lives in
each component's doc and behavior header; this entry records what a later
pass must treat as chosen, not accidental.

- **figure/gallery are static by design.** Neither ships a behavior module;
  the served figure/grid IS the component, and there is nothing to gate on
  `data-blocks-ready`. Intrinsic dimensions are required props (zero CLS by
  construction, zero a build error); alt is required or explicitly
  `decorative`, and the contradictions (caption+decorative, zoom+decorative,
  long-description+decorative) refuse to build. The source's hard coupling
  to one site's shell became the explicit one-sided **container contract**:
  the consumer marks their widest scrollbar-free element
  `blocks-media-container` (or declares `container: blocks-media /
  inline-size`), wide/bleed blocks sit at the top level of the flow, and
  breaking the contract fails soft to column width. Widths are measured in
  `cqi`, never `vw`, because 100vw counts a classic scrollbar. The gallery's
  wrapper semantics are conditional — `<figure>` with a caption,
  `role="group"` named by visually hidden document text with a label, plain
  `<div>` with neither — so an unnamed group never announces as "group";
  caption+label together is refused (two names can disagree). Every
  style-bound prop (`ratio`, `aspect`) is parsed and re-emitted, never
  passed through: an inline custom property is a real injection point. Dark
  variants ride `<picture>` + `prefers-color-scheme`, which follows the OS —
  a site that pins a theme against the OS serves the OS's variant; platform
  limit, stated in the doc rather than papered over. `srcset` width
  descriptors without `sizes` refuse to build (the browser would assume
  100vw and download the largest candidate for a column figure), on both the
  light and dark pairs.
- **lightbox: the served state is NOTHING, and that is the correct §1
  reading, not an exemption.** The progressive-enhancement invariant
  protects content, and the figure and gallery ARE the served content —
  complete without this component. Everything visible about the feature
  (trigger, dialog, zoom ladder) is interaction, created only when behavior
  exists to answer it; serving a dead trigger to wire up later is the exact
  shape §1.2 forbids (a control whose name predates its behaviour). The
  platform does the hard parts: native `<dialog>.showModal()` for focus
  containment, real-pixel sizing in a real scroll container so panning is
  native scroll. Every zoom mode (contain/width/height fits, steps, wheel,
  pinch, double-tap) funnels through the one keyboard-reachable
  `setScale()` core — a mode that routes around it breaks the
  by-construction keyboard completeness. The ladder's ends and the set
  buttons are `aria-disabled`, never `disabled` (the source dropped focus
  to `<body>` at max zoom). The wheel is an option (`wheel="zoom" |
  "scroll"`); set navigation announces through one debounced polite region
  and never wraps; close returns focus to the trigger of the image the
  reader was LAST inspecting.
- **The trio is coupled by two contracts, not by imports.** `<Figure zoom>`
  stamps `data-zoom` and knows nothing else; the lightbox runtime finds the
  mark and builds the trigger; its set flow gathers prev/next from the
  nearest `.blocks-gallery` ancestor. Three separate registry items —
  renaming the class or the attribute breaks the coupling, and each side's
  doc records the contract.
- **carousel: no autoplay, ever, in any variant — kit policy on
  DECISIONS-level footing** (WCAG 2.2.2; also in the roadmap's Non-goals).
  No timer, no wheel hijack; a variant that auto-advances does not merge.
  The picker is a real tablist with manual activation (arrowing moves focus
  without swapping the image), step buttons are `aria-disabled` at the ends
  so focus is never dropped, announcements flow through one debounced
  polite live region, and the served state is a plain vertical figure list:
  controls render `[hidden]` and `role="tabpanel"` is absent until the
  runtime attaches (an orphan tab panel would announce beside tabs that do
  not exist). The filmstrip variant carries the gear-shelf mechanics with
  the audit's gaps closed: conditional tab stop (no stop when content fits,
  never removed while focused) and a hidden `aria-describedby` operating
  hint.
- **video: the enforcement is the product; the player is the platform's.**
  Exactly two legal states — a same-origin `<track kind="captions">` or a
  typed `silent` claim owing a text equivalent — else the build fails; the
  silent claim is ffprobe-verified when ffprobe is on PATH, with
  `probe="off"` as the documented escape hatch. `label` is mandatory (a
  captioned-but-anonymous video cannot ship). **No autoplay attribute ever
  ships**: no prop emits one and the runtime strips a hand-written one
  defensively. The demo loop is script-opted-in only after reading
  `prefers-reduced-motion` live, stands down mid-loop when the setting
  changes, and an explicit pause on the 44px toggle outranks the
  IntersectionObserver. The audio-description path is enforced: audio-
  bearing video needs `descriptions`, `describedSrc`, or a typed
  `noAudioDescription` claim; the described-version control is a real link
  before enhancement and an in-place source swap (playhead preserved,
  modified clicks passed through) after.
- **embed: one consent facade, per-provider ADAPTERS that are data plus
  build-time URL derivation — never per-provider behaviors.** The served
  control is a real form (YouTube's watch GET) or a real link (where query
  params must survive) to the real destination; the link-vs-form asymmetry
  is adapter API. Nothing loads from the provider until the reader asks —
  no preconnect on hover either (an SNI handshake is still a disclosure) —
  and the poster is build-guarded self-hosted, with the derived embed/link
  hosts joining the refusal list so even the generic adapter refuses a
  poster from the origin it fences. The Figma keyboard-trap discipline is
  the default for EVERY provider: focus moves to a close control OUTSIDE
  the frame, close/restore exists everywhere, Escape works while focus is
  outside the frame, the escape-hatch link is served HTML that survives
  every failure state, and the swap is announced through a served
  `role="status"` region. Names are rewritten only after the intercept
  provably attaches; modified activations pass through. Consent persistence
  is opt-in and default OFF, stored client-side per provider — and per
  embedded ORIGIN for the generic iframe adapter, whose provider string
  would otherwise alias every generic embed into one consent; close revokes
  the bit, and Save-Data/`prefers-reduced-data` (read live) vetoes every
  auto-upgrade. The runtime never constructs third-party URLs from author
  strings: adapters derive and validate at build; the runtime reads the
  result.
- **Mechanical follow-through:** carousel, embed, lightbox, and video are
  all bare-import `customElements.define` modules, so all four are listed
  in core's `sideEffects` (entry 9's rule); figure and gallery ship no
  behavior and correctly are not. registry.json remains the items/*.json
  files minus `$schema`, alphabetical. The playground's media demo assets
  (the four-seasons gallery set, the neutral embed poster, the light/dark
  diagram pair) are hand-authored SVGs with literal colors — pictured
  content, not kit CSS, per entry 13 — and the embed poster deliberately
  carries no play glyph and no provider chrome: the component draws its own
  glyph disc, and a triangle baked into the picture would read as a control
  that is not one.

Must not quietly undo: an autoplay/timer path in any carousel variant or
any video prop that emits `autoplay`; serving any lightbox UI in HTML, or
adding a zoom mode that does not route through `setScale()`; swapping any
`aria-disabled` end (lightbox ladder/set, carousel steps) back to
`disabled`; renaming `.blocks-gallery` or the `data-zoom` attribute without
updating both sides of the trio contract; making figure/gallery dimensions
or the alt-or-decorative rule optional, or passing `ratio`/`aspect` through
unparsed; letting an embed reach its provider before activation (a
provider-hosted poster, a preconnect, persistence default-on, or
provider-keyed consent for the generic adapter), or removing close-as-
revocation and the live Save-Data veto; weakening video's two-legal-states
guard, its mandatory `label`, or the ffprobe check's default-on; removing
any of the four new behaviors from core's `sideEffects`.

## 15. tabs: the panel tab stop must rove (amends entry 8) (2026-08-11)

Entry 8 recorded "conditional panel tabindex" as ported verbatim from the
seth-future source. The condition was ported; the source's *reason for
getting away with it unconditionally* was not, and the gap was a real
keyboard defect.

The source hid non-selected panels with boolean `hidden`, which is
`display: none`, which removes an element from the tab order outright — so a
blanket `panel.tabIndex = 0` was harmless there. This port hides them with
`hidden="until-found"` (entry 8's own first bullet), and until-found is not
display: none: per spec the element's CONTENTS are skipped via
`content-visibility: hidden`, but the element ITSELF still generates a box
and remains focusable. Setting the tabindex once at enhance time therefore
left every hidden panel in the tab order.

**Measured** in Chrome 148 (headless, real `Input.dispatchKeyEvent` Tab
presses over CDP, 1280x900, playground `/tabs/`). Before: tabbing off the
first tab row landed on all three hidden panels — `656x0` boxes, invisible,
with unreachable contents — three dead stops on one page. After: the
sequence is tab row → shown panel → next set's tab row → shown panel, and no
hidden panel appears. Verified on both paths into `select()`: arrow keys, and
real fragment navigation into an until-found panel (the browser lifts
`hidden` and fires `beforematch`), which leaves exactly one panel at
tabindex 0.

The fix is the shape carousel.ts already used — its `enhanceTablist` carries
a "ROVING, not unconditional" comment naming this exact trap, written during
the wave-2 extraction; tabs.ts predates it and never got the correction.
`select()` is still the single writer: it now moves the panel stop (0 on the
shown panel, -1 on the one being put away) alongside `aria-selected`, the
tabs' roving tabindex, and `hidden`. APG's condition is unchanged and is now
computed once into `panelIsStop` — a panel whose content is already focusable
(the demo's link panel, a highlighted code fence) never gets a stop in either
state, verified: selecting it puts Tab straight onto the link.

The served document is untouched — the skin emits no panel `tabindex` at all,
so this is entirely a post-enhancement concern and the no-JS state is the same
run of headed sections it always was.

Must not quietly undo: setting `panel.tabIndex` outside `select()`, or making
it unconditional again on the theory that `hidden` handles it — it does not,
for until-found panels. A future component that hides content with
`hidden="until-found"` and makes it focusable owes the same rove.

## 16. Wave 3 structure & navigation decisions (2026-08-11)

Eight components — table-of-contents, breadcrumbs, page-nav, pull-quote,
meta-list, link-list, and the `prose` bundle (prose-table, prose-pre,
prose-link) — extracted through the per-chain extract → adversarial review →
fix pipeline. The decisions worth keeping:

- **Zero-JS components host their own strings.** breadcrumbs, page-nav,
  pull-quote, meta-list and link-list invent user-visible text but have no
  core behavior to hold a strings surface, so the strings and their
  undefined-ignoring merge helper live in each component's `guards.ts`. New
  house pattern for static components; conventions §6 is satisfied wherever a
  component contains no baked English at all (table-of-contents' single
  `label` prop is the visible text AND the landmark name, so it needs no
  strings object — the tabs precedent).
- **The served state is the safe superset; enhancement SUBTRACTS** (prose).
  The scroll region's tab stop, `role="group"`, `aria-labelledby` and
  `aria-describedby` all ship in the served HTML, and the runtime removes them
  when the content fits. The inverse would leave a no-JS reader with an
  unreachable overflow scroller, which is the WCAG 2.1.1 failure the
  component exists to fix. The name, hint, and stop toggle in lockstep from
  one function, and are never demoted while the scroller holds focus
  (blur-deferred — the narration-FAB discipline from entries 11 and 14).
- **Scroll regions are named by REFERENCE, not by copy**: `aria-labelledby`
  points at the table's own `<caption>` or the code block's hidden name span.
  One piece of document text, two references, no drift.
- **A data table has a name or it does not build**: caption XOR label, blanks
  refused — the alt-or-decorative shape applied to tables, closing the one
  guard hole the audit found in the source directory.
- **link-list resolves the hostname asymmetry by folding the host into the
  accessible name.** Two honest states only: `host="show"` (rendered and read)
  or `host="off"` (rendered for nobody). Information shown to sighted readers
  and hidden from assistive technology is not a third option — it is the
  defect. New tabs are off by default (WCAG G200) and, when enabled, carry the
  announcement (G201) plus `rel="noopener noreferrer"` the guard will not let
  you drop.
- **meta-list ships no tooltip.** The source's icon-term hover bubble depended
  on a component whose WCAG 1.4.13 behavior the audit could not verify, so the
  term's word is document text in every configuration — visible by default,
  visually hidden beside a glyph, and RESTORED to visible in print (paper has
  no accessibility tree; a printed mark with no word is a fact with no name).
  The dependency-injection `iconTerm` prop became a plain named slot, rendered
  to a string so nothing focusable can hide inside an `aria-hidden` glyph.
- **table-of-contents ships two variants that never layer**: `rail` (in flow,
  lifted into the margin at the pin breakpoint) and `disclosure` (sticky
  native `<details>`). Both on one page would put two contents lists in the
  accessibility tree. `hash` mode does not intercept the click at all — the
  platform performs the fragment navigation, which is why that mode can
  honestly claim `hashchange`. There is **no live region**: a scrollspy fires
  on every scroll gesture, and `aria-current` is a property of the row, there
  when the reader arrives rather than announced over their reading.
- **No CSS in table-of-contents gates on `[data-blocks-ready]`**, recorded as
  a verified property rather than an omission: nothing in it is hidden or
  rearranged by enhancement, so there is nothing to gate.
- **breadcrumbs' current crumb carries weight, position, and `aria-current`**
  — the source's faintest-ink treatment is inverted to full ink plus
  semibold, so the current page is never signalled by colour alone; hover and
  focus add an underline (shape first, ink second).

Must not quietly undo: adding a tooltip-only affordance anywhere in these
components; letting link-list render host text that assistive technology
cannot reach; adding a live region to the scrollspy; making the prose tab
stop additive (enhancement-added) rather than subtractive; or removing a
scroll region's name while it holds focus.

## 17. Wave 3.5 editorial conversion decisions (2026-08-11)

Four components — call-to-action, product-card, product-shelf, subscribe —
extracted through the per-chain extract → adversarial review → fix pipeline.
This wave is the one that tests the charter's edge, so the boundary is
recorded here before the component-level decisions.

- **The charter boundary this wave tests.** These are the blocks an article
  uses to move a reader somewhere, and every one of them is the kind of
  component that elsewhere ships a vendor SDK. blocks ships the
  **presentation**, the **accessibility contract**, and the **honesty
  contract** — and nothing else. No backend, no analytics call, no identity
  flow, no payment step, no third-party script, no tracking pixel. Every
  component in the wave is **inert until a consumer points it at their own
  destination**: `action` is required on subscribe precisely because the kit
  has no endpoint to default to, prices and availability are consumer strings
  the kit never fetches, and a card's link goes wherever the author typed. A
  component here that quietly made a network request, or that showed one
  class of reader something it hid from another, would be a defect no matter
  how well it was coded. Two consequences already enforced: `price` owes a
  `priceAsOf` (a number the kit cannot refresh is a claim about a moment, so
  the card prints the moment), and subscribe's `handler` is an **enhancement
  over `action`, never a replacement** — a missing handler at submit time
  posts the served form rather than swallowing the reader's press.
- **The affiliate/sponsored/gifted disclosure is a build guard, and the guard
  is about POSITION as much as presence.** A card marked with a relationship
  and no disclosure does not build. The disclosure is the **first element in
  the card — before the picture, before the name, before the link** — and it
  is the link's `aria-describedby` target, both enforced (`assertProductCard`
  on the component path, `assertProductCardMarkup` on the hand-written one,
  which refuses a disclosure that has gone missing, gone last, or gone
  hidden). Reading order serves the reader going down the page; the
  association serves the one who arrived at the link by Tab or through a link
  rotor. A disclosure met *after* the link has already failed at its only job
  — the FTC standard is proximity and unavoidability, not existence — so a
  card cannot be arranged the other way round, because the template does not
  offer the other order. There is a default sentence per relationship and
  **no empty default**: the honest thing has to be what happens when the
  author types nothing. `relationship="affiliate"` is a claim about a LINK
  and is therefore a build error on a card with no url; `sponsored` and
  `gifted` are claims about the arrangement and are legal without one. This
  is a shape check, not legal advice, and the doc says so.
- **Gating is honest or it is not shipped: gated content is ABSENT from the
  DOM, never hidden in it.** `<Subscribe variant="unlock">` renders its
  children only when the server-supplied `unlocked` is true; when it is
  false the slot is not rendered and the text is nowhere in the HTML — not
  in a `[hidden]` element, not in a `<template>`, not in a data attribute.
  Visually hidden gated text is bypassable with devtools and shows a crawler
  what it hides from a reader, which is cloaking rather than a paywall. This
  is the one place the kit's own progressive-enhancement invariant would
  read the wrong way if applied mechanically: the withheld content is not
  content this document has, so §1 is satisfied by the served document being
  complete and TRUE. `unlock` therefore cannot be `submit="async"` (the
  answer changes what the server would render, so the reader gets a real
  navigation), the open gate renders no wrapper, card or badge at all, and
  the hand-written markdown path refuses the unlock variant outright —
  a markdown body has already been rendered by the time anything reads it.
- **No whole-card link, and the evidence is the source's own GearCard.** The
  audit measured what the pattern costs: an `<a>` wrapped around a card
  concatenates name + reason + host + the new-tab note into ONE accessible
  name — a paragraph where a link rotor wants a phrase — takes the words away
  as words (nothing inside a link can be selected without dragging it), and
  collapses a block a sighted reader scans in three parts into one tab stop.
  So the card is not a control: in product-card the NAME is the link, inside
  its own heading, and its accessible name is the product plus the
  destination host and nothing else; in call-to-action the heading and the
  sentence are string PROPS rather than slots, so there is no shape of the
  props and no slot through which a second control could arrive — one
  focusable element per card, by construction, verifiable by reading the
  file. The trade the source made to justify the whole-card link is kept
  anyway (the focus ring is drawn on the name and the card lifts with it
  through `:focus-within`), and the other two audited defects went with it:
  the reason is **not** line-clamped (there is deliberately no clamp knob —
  a reason that overruns is content to fix, not text to hide) and the host is
  in the accessible name or rendered for nobody (entry 16's link-list
  resolution, applied again).
- **subscribe is a no-JS-first form, and enhancement only adds.** A real
  `<form action method="post">` with a real `<label for>` bound to
  `type="email"` + `autocomplete="email"` + `inputmode="email"`; POST only,
  because a GET form puts the address in the query string. With no script it
  validates (the browser's constraint validation, with the field's own
  messages carried as document data on the input so a fallback falls back to
  the BROWSER's localized string, not to English from a bundle) and submits
  (the browser's navigation) to the consumer's endpoint. Enhancement adds
  inline messages associated by `aria-describedby` and flagged with
  `aria-invalid`, and one served polite live region that both outcomes reach
  — success and failure alike. **The submit button is never disabled, in any
  state**, and is never the error channel. `hiddenFields` is the only field
  API: no honeypot, because an invisible required field is a trap for the
  screen-reader and autofill users it catches first.
- **Mechanical follow-through.** product-shelf and subscribe are bare-import
  `customElements.define` modules, so both are listed in core's
  `sideEffects` (entry 9's rule); call-to-action and product-card ship no
  behavior and correctly are not, and `behaviors/scroll-region.ts` — the
  shared base class carousel, prose and product-shelf now extend — is not,
  because it defines no element and is consumed by name. registry.json stays
  the items/*.json files minus `$schema`, alphabetical, regenerated
  mechanically. Demo images are the shared `/placeholder-600x400.svg` at
  600×400 (AGENTS.md rule 8), and every `action` on the playground's
  subscribe page points at a path on this origin that does not exist: the
  page's own registered submit callbacks — one that resolves ok, one that
  fails — are what make both status states reachable without an endpoint and
  without anything leaving the page.

Must not quietly undo: shipping a backend, an analytics call, an identity
flow, a payment step, or a third-party script/pixel in any component of this
wave; moving a disclosure after the link, dropping its `aria-describedby`,
hiding it from any class of reader, or adding an empty default that satisfies
the presence check; rendering gated content into the DOM and hiding it with
CSS, `[hidden]`, or a `<template>`; making any card clickable as a whole,
re-introducing a line clamp on the reason, or adding a second control to a
call-to-action card; disabling the subscribe submit button, making the
callback path a replacement for `action`, dropping the real `<label>` for a
placeholder, adding a honeypot field, or switching the form to GET; and
removing product-shelf or subscribe from core's `sideEffects`.

## 18. Wave 4: the markdown pipeline packages (2026-08-11)

Three packages — `@blocks-md/rehype` (five upgrade plugins),
`@blocks-md/remark` (five directives + nine lint rules) and
`@blocks-md/specimens` (three token specimens) — extracted through the same
per-chain extract → adversarial review → fix pipeline as the component waves.
This is the first wave that ships npm packages rather than Astro skins, so the
rules below are about a different surface, and they are the ones a later pass
must treat as chosen.

- **Why the wave exists (the moat).** Every surveyed kit assumes you
  hand-author JSX or Svelte templates; none of them meet an author in the
  remark/rehype pipeline, which is where editorial sites actually live. The
  kit's components are *designed* to be produced this way — served HTML is
  complete without JavaScript by contract (entry 4), so a plugin that emits it
  is safe on any static site, and the behaviour that upgrades it further is a
  versioned npm dependency the page opts into. "Consumable from a markdown
  pipeline" is a core requirement no competitor has, and the guards
  architecture (conventions §8) is what makes it more than a codemod.

- **Emit the served contract — plugins write what the shipped behaviours bind
  to, never a lookalike.** The plugins' output is not "markup like the
  component's"; it is the component's, byte for byte, and the packages' tests
  assert that (`with class alone the output is byte-identical to
  <Tabs class label>`). Two consequences that are not negotiable:
  **rehypeTabs never emits a tablist** — the served state is a run of headed
  sections, all visible, and the picker is built at runtime from those
  headings (entry 8, restated because a build-time tablist is the obvious
  "optimisation" and it deletes the no-JS document); and
  **rehypeFootnotePreview claims `data-blocks-ready` on every reference it
  names**, because the runtime's idempotence runs through that attribute — a
  reference named at build time and not marked would be named a second time
  and announce "Footnote Footnote 1". The coupling is the mark, not a
  convention. Verified end to end on the playground's `/markdown/` page: the
  pipeline-built tab set enhances into a tablist named "Language", and the
  pipeline-built footnote opens a preview panel captioned from the
  `data-blocks-footnote-marker` the plugin stamped.

- **Guard parity: a pipeline refusal is as strict as the skin's guard.** Every
  invariant the Astro components refuse at build time is refused here, through
  `file.fail`, with the file, the line, the fix and a greppable rule id —
  alt-or-decorative, intrinsic dimensions, a named tab set, a named data
  table, no-alt-no-zoom, and nine markdown-level rules whose default severity
  is `error`, not `warn`. A rule may be turned off only when another pass in
  the same pipeline enforces the same invariant more precisely: the playground
  turns `no-bare-image` off **because `rehypeFigure` is downstream measuring
  the file**, which removes the reason the rule exists. Turning it off without
  that downstream pass is weakening a guard, and so is softening the lint
  default to `warn` to get a build green.

- **The remote-image limitation is deliberate and stated, not worked around.**
  `rehypeFigure` measures intrinsic dimensions by reading the file on disk and
  **never fetches a remote URL** — a build that reaches out depends on somebody
  else's uptime, fails offline, and pings a third party on every rebuild. So a
  remote `src` owes explicit `width` and `height`, and without them it is a
  build error naming the path that was tried. The same reasoning is why the
  probe list is a fixed set of formats read from the header bytes rather than
  a decoder dependency.

- **The specimen principle: documentation is derived, never copied.** A swatch
  is filled with `var(--token)` so a parser bug is *visible* rather than
  plausible; a type sample is set at `var(--blocks-fs-…)` so a reader who
  raised their font size sees their own scale; a spacing bar's width IS the
  token; and every ratio is recomputed on every build from the same file the
  browser reads, publishing the **lower** of the two live gamut behaviours
  (conventions §2). `use` (`text` / `non-text` / `decorative`) is the one input
  that cannot be derived, because 1.31:1 is a failure for body text and is
  correct for a hairline divider — and getting it wrong is not cosmetic: the
  playground's first token page graded `--blocks-rule` as non-text and printed
  "below 3:1" beside a line tokens.css calls "exempt from text contrast because
  they carry none". The ramps are therefore split by PURPOSE, not by "which
  colours exist".

- **One recorded disagreement, left recorded.** `colour.ts` and tokens.css give
  different §13 answers for the same illustrative colour: `oklch(0.72 0.3 293)`
  maps to `#AB89FF` (6.61:1 on the dark raised plane) under §13's
  just-noticeable-difference clause, which the package implements, and to
  `#AA8DFF` (6.78:1) under a plain constant-lightness chroma reduction, which
  the tokens.css comment quotes. Independently recomputed this wave and both
  arithmetics check out for the hex each names. The PUBLISHED number is
  unaffected — the per-channel clamp `#B466FF` is the lower in both readings
  and agrees to the hundredth at 5.35:1 — so the divergence is confined to the
  informational half of one comment, and `colour.ts` says so in its own header.
  Resolving it silently in either direction would lose that note.

- **Mechanical follow-through.** The three packages follow `packages/core`'s
  shape (`@blocks-md/<x>`, 0.0.0, ESM, MIT, exports map, `files`,
  `publishConfig.access: public`, a `check` script running `tsc --noEmit -p .`),
  declare every unified/unist/hast/mdast utility they import, and export named
  plugins only — a pipeline reads better when the plugin in it says what it is.
  `@blocks-md/rehype` and `@blocks-md/remark` publish compiled `dist` (their
  `.ts` import specifiers are rewritten on emit); `@blocks-md/specimens` ships
  source, because its Astro components are source by nature and `src/node.ts`
  is the only module that touches Node. The playground gained two pages that
  render NO kit component — `/markdown/` and `/tokens/` — and the nav landmark
  was renamed from "Component demos" to "Demo pages" to stay true.

**Known gap, recorded rather than patched:** `remarkBlocks` writes
`file.data.blocks.runtime` so a consumer can load a behaviour only on pages
that need it, and its scope is what *remark* saw. A tab set produced by
`rehypeTabs` from a run of code fences is downstream of remark and therefore
absent from that list, so a pipeline that runs both and gates its script tags
on the list alone serves a tab set whose picker never arrives. It is not a
broken page — the served run of headed sections is the contract — which is
exactly why it is worth writing down: the failure is silent. The playground's
`/markdown/` page loads the behaviours unconditionally and says why. The fix
belongs in a pass that can own both packages' vfile shape at once.

Must not quietly undo: emitting a build-time tablist from `rehypeTabs`, or any
plugin output that diverges from the component's served markup; dropping
`data-blocks-ready` from a reference `rehypeFootnotePreview` has named;
softening the lint default from `error` to `warn`, or turning a rule off
without the downstream pass that enforces the same invariant; making
`rehypeFigure` fetch a remote image, or letting a remote `src` through without
explicit dimensions; grading decorative lines as `non-text` in a specimen (or
adding a fourth `use` that guesses); replacing a derived specimen number with a
typed one; and resolving the recorded §13 disagreement by deleting one side of
it.
