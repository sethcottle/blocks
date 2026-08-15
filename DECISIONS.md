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

  **Superseded for `@blocks-md/specimens` (2026-08-14): it publishes compiled
  `dist` too.** The reasoning above had the Node exposure exactly backwards.
  That `src/node.ts` is the *only* module touching Node is not what makes
  shipping it as source safe — it is what makes it unsafe, because that module
  is the one Node itself loads, and Node refuses to strip types from anything
  under `node_modules`. Installing the package from a tarball and importing
  `@blocks-md/specimens/node` failed outright:

  ```
  Error [ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING]: Stripping types is
  currently unsupported for files under node_modules, for
  "…/node_modules/@blocks-md/specimens/src/node.ts"
  ```

  The workspace could never have caught this: in-workspace the package is a
  pnpm symlink read through Vite, so nothing ever asks Node to load the file.
  It reproduces only against a packed tarball, which is now how it is checked.
  `.` and `./node` therefore resolve to `dist`; the three `.astro` components
  and `specimen.css` still resolve to `src`, because a `.astro` file is source
  by nature and only Astro's compiler reads one. `src/astro` is excluded from
  the build for that reason — `tsconfig.build.json` records the one visible
  consequence, that a page using both surfaces parses the token file twice.

  What was NOT changed, having been verified rather than assumed: the
  `import.meta.resolve("@blocks-md/core/styles/tokens.css")` in `node.ts` was
  already correct. It resolves a package NAME through core's exports map, so
  it survives pnpm's isolated store (confirmed: it resolves into `.pnpm/…`,
  where a relative walk to a sibling `node_modules` would not), and core's
  `files` ships `src`, so the target is in core's published tarball —
  confirmed against `npm pack` output, not the worktree. Core also stays an
  OPTIONAL peer dependency: with core absent the call throws the message it
  was written to throw, naming both ways out, which is the designed answer for
  a consumer who brings their own token file.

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

## 19. Systems review: composition ownership, unification, and the distribution guard (2026-08-11)

The 2026-08-11 whole-kit systems review (`docs/systems-review.md`) found 17
"fix before publish" items. Every component had passed its own adversarial
review and every one was correct alone; **five of the seventeen were
composition defects, and none of them was visible from inside one component.**
The root cause it named was not a bug: it was that nothing in the kit recorded
who owns what. This entry records the answer, plus the unifications and the
distribution guard that landed with it.

### 19.1 Composition ownership is now normative (conventions §11)

`docs/conventions.md` gained a §11 with three parts — what may nest, who owns
the document/keyboard/top layer, and the ownership map — and §10 gained a
seventh definition-of-done item pointing at it. The rules in force:

- **A behavior MUST NOT cache a fact about DOM it does not own.** A fact about
  the *served document* (did the author write a `tabindex` here?) may be read
  once, because nothing in the kit changes it, and the read says so in a
  comment. A fact about the *rendered page* (is anything inside this focusable?
  does this overflow?) is live: recompute at every write and watch with a
  `MutationObserver` scoped to the subtree you are answering about. **The first
  frame is a change too** — a neighbour's first measurement lands on a
  `ResizeObserver` callback, which is after your `connectedCallback` has
  returned, so an answer computed there is already stale for the panel every
  reader sees first. An observer, not a cross-component event: an event needs
  every neighbour to remember to dispatch it, which is a contract enforced by
  nothing, and it cannot fix the startup case at all.
- **Writing outside your own subtree is allowed, and must be declared.** Three
  behaviors legitimately enhance the whole document; that is the design, because
  a lightbox that only enhanced its own children would have to be rendered
  inside every figure. Every document-wide write, document/window listener and
  top-layer surface goes in the §11.4 table, in the behavior's file header, and
  in the component's doc.
- **Page-wide means page-owned.** A behavior that claims document-wide elements
  is the page's single owner of them, first-wins, through a window registry so
  duplicate bundles share one answer. A second instance takes nothing, prints
  one console warning naming exactly which of its options are being ignored,
  and stands by. **Teardown hands the page over to the standby rather than
  dropping it.** Stripping an enhancement page-wide because one element was
  removed is the failure this rule exists to prevent.
- **A document-level key binding must veto rather than assume**, by walking
  `composedPath()`: an editable, a form control, or a role that already answers
  the key; **a focusable element with somewhere to scroll**
  (`tabIndex >= 0 && (scrollWidth > clientWidth || scrollHeight > clientHeight)`)
  — the behavioral test, required *instead of* a role list, because every
  focusable scroll container this kit mints is `role="group"` and so is the
  narration player's own floating control, which would otherwise veto its own
  shortcut; and **a modal `<dialog>` that does not contain the thing the key
  would operate.** That last one settles the general question the kit had never
  answered: *a page-wide shortcut must not act for a region the platform has
  declared inert.*
- **At most one modal top-layer surface at a time**, and non-modal top-layer
  surfaces yield to it.
- **Replacing a platform navigation means replacing all of it**, including the
  reveal algorithms. `pushState` performs no fragment navigation, so nothing
  else runs them.

**Only two components bind a key on `document`**, and each binds exactly one:
narration (Space, ref-counted across instances) and footnote-preview (Escape,
deliberately without `preventDefault` so an outer control can also act).
table-of-contents' Escape is bound on itself, which is why it owes no veto.
**Three claim a top-layer surface**:
lightbox (`<dialog>.showModal()` — the only modal one), footnote-preview and
narration (both `popover="manual"`). **Three write outside their own subtree**:
lightbox, footnote-preview and table-of-contents. A fourth behavior writing
document-wide without adding itself to §11.4 is a review failure, not a style
preference.

### 19.2 The five composition fixes

- **table-of-contents reveals its target before it measures.** In `history="push"`
  and `"none"` the row handler replaces the anchor's fragment navigation, and a
  fragment navigation reveals its target first. `revealAncestors()` restates the
  platform's two algorithms — fire a bubbling, non-cancelable `beforematch` at
  each `hidden="until-found"` ancestor then drop the attribute; set `open` on
  each closed `<details>` ancestor whose subject is not inside its `<summary>` —
  outermost first, before anything is measured. The cheaper alternative the
  review offered (return early like `hash` mode and write history from a
  `hashchange`) was **rejected**: the platform always writes a history entry,
  which `none` mode exists to avoid, and always fires `hashchange`, which `push`
  mode documents it does not, so one row would navigate observably differently
  from the row above it depending on where its heading happened to live.
  Measured, `history="push"`, a row pointing into a hidden tab panel — before:
  panel `until-found`, `scrollY` 0, focus on `<body>`, address bar reading
  `#h-android`. After: panel revealed, scrolled 720px, focus on the heading, and
  the tab set followed through its own `beforematch` listener into `select()`.
  A row into a closed `<details>` flips `open` false → true the same way.
- **tabs asks its panels' focusability live.** The frozen `panelIsStop` snapshot
  is gone, replaced by `ownsStop` (asked once — a fact about the served
  document: the skin emits no panel `tabindex`, so one in the markup is the
  author's), `wantsStop(panel)` (asked live at every write) and `setPanelStop`
  as the one writer, plus a `MutationObserver` over the element's own subtree.
  The two directions are deliberately asymmetric: a stop is granted only to a
  panel that is shown **and** currently wants one, and withdrawn from every
  panel that is not both, whatever the predicate says now.
- **lightbox owns the page explicitly.** An ordered, window-keyed instance list
  whose head is the owner by construction; only the owner runs `enhanceAll()`;
  a non-owner warns and stands by; `teardown()` deregisters first and hands the
  page to the new head. Measured: with the owner removed and no manual
  `refresh()`, both figures came back under the survivor's own strings.
  Positional scoping (`compareDocumentPosition`) was **rejected**: it splits one
  article's figures across two option sets and enhances nothing at all when the
  single instance is rendered after its figures, which the skin permits.
- **narration's Space veto is behavioral, not a role list.** One test added to
  the `composedPath` walk — focusable *and* has somewhere to scroll. The role
  list is untouched on purpose.
- **narration does not act for an inert page.** A second test vetoes when the
  path crosses a `<dialog>` matching `:modal` that does not contain the active
  player; `NarrationController` gained `isInside(container)` so the coordination
  layer stays a set of capabilities rather than DOM handles, and a player
  *inside* the open dialog keeps its shortcut. `:modal` is feature-probed once
  and falls back to `[open]` for the two engine versions that shipped `<dialog>`
  before it (Safari 15.4–15.5, Firefox 98–102) — that fallback over-vetoes only
  for a non-modal open dialog, which costs a keystroke and never steals one.
  Popovers are deliberately **not** barriers: they leave the rest of the page
  live, so they make nothing inert.

**`[tabindex]` is not "in the tab order", and the difference is a defect.**
Found while re-proving the tabs fix, not by the review. `FOCUSABLE` matched a
bare `[tabindex]`, and `tabindex="-1"` means *programmatically focusable and
deliberately out of the tab sequence*. table-of-contents stamps exactly that on
every heading it spies, anywhere in the document — so on the §11.5 composition
(a TOC row pointing into a tab panel) the shown panel counted a `-1` heading as
focusable and withdrew its own stop, leaving no way into the panel at all.
Measured on that page: panel `tabindex="-1"` with nothing tabbable inside;
taking the TOC's stamp off the heading restored `"0"`; putting it back took it
away again. `wantsStop` now filters matches through `node.tabIndex >= 0`, the
platform's own answer, which also settles `tabindex=""` (invalid, reports -1)
and a natively focusable control taken out of the order. After: `"0"` on the
shown panel, no stop on the two panels that hold a fence or a lightbox trigger,
and the rove intact across tab changes.

### 19.3 Amendment to entry 17: carousel does not extend the scroll region

Entry 17's mechanical-follow-through bullet describes
`behaviors/scroll-region.ts` as "the shared base class carousel, prose and
product-shelf now extend". **That was true of prose and product-shelf and never
true of carousel**, which extends `BaseElement` and imported only the two
arithmetic functions — and the sentence is exactly why a later pass would not
look there. Entry 17 stands as written for everything else; this amends that
clause, in the manner of entry 15 amending entry 8.

The arithmetic had not drifted (both called `overflowState`); the **state
machine** had, six ways: one observed box instead of four observation triggers,
no `promoted` write guard (two attribute mutations per scroll frame, per
filmstrip), a hint span nothing ever hid, `role`/name not in lockstep, a
wholesale `aria-describedby` removal where the shared copy subtracts only the
hint's id, and a teardown that did not restore the served hint's visibility.

Carousel **cannot** subclass `BlocksScrollRegion` — one class registers under
one tag name, and `<blocks-carousel>` is also two tablist variants that are not
scroll regions at all. So the machine was extracted from the class into an
exported `attachScrollRegion(init)` with a `destroy()` handle, and the filmstrip
calls it. Two things the extraction had to carry, both new API on the shared
machine and both load-bearing:

- **`additive`.** The prose and product-shelf scrollers are *served*, so their
  stop is subtractive and DECISIONS 16 governs it. The filmstrip scroller only
  exists under `[data-blocks-ready]` (carousel.css gates `overflow: auto hidden`
  on it), so there is no served overflow that could be unreachable: the stop is
  minted where the document had none. Both remain correct; the flag is what
  keeps them one implementation.
- **`handover`.** The carousel's served root already carries
  `role="group" aria-labelledby`, so copying the name onto the stage nested a
  second group with an identical accessible name inside the first — one set of
  content announced as two groups, forever. The name is now moved to the region
  while it holds the stop and moved back when it does not. Measured on the built
  filmstrip: root `role`/`aria-labelledby` null, stage `role="group"` carrying
  the label id, and **0 stage attribute mutations across 20 scroll frames**
  (before: two per frame).

The skin now serves the filmstrip hint `hidden` and the shared machine un-hides
it on promote, so the served document never claims arrow keys that do nothing.

### 19.4 The unifications from the sweep

Each of these was several names for one concept. The pre-1.0 window is the
only time they are free to fix, so they were fixed rather than recorded as
debt.

- **`headingLevel` + `heading`, kit-wide.** Three names for the level
  (`level`, `headingLevel`, `labelLevel`) and four for the text (`heading`,
  `title`, `name`, `label`) became `headingLevel` and `heading` in every
  component that renders a heading — tabs, call-to-action, product-shelf,
  subscribe, product-card, table-of-contents. Breaking, and deliberately taken
  now. table-of-contents keeps `label` for its text: DECISIONS 16 records that
  it is the visible text *and* the landmark name, which is a different job.
- **The new-tab announcement is one contract.** One key (`newTab`), one value
  (`" (opens in a new tab)"`), the **leading space in the string and never in
  the markup**, and `data-blocks-part="<component>-new-tab"` on the span, in all
  seven components that announce one. narration's `newTabNote` is gone; embed's
  space moved out of its template into its default; embed and narration gained
  the missing part hook. Written into conventions §6. A translator writes one
  localized value and applies it everywhere — the failure this prevents is a
  double space in one component and a word-run ("littlelink.io(opens in a new
  tab)") in the next.
- **`blocks-table-of-contents`, not `blocks-toc`.** The element, the ten parts,
  the sixteen component tokens and the marker attributes all spell the
  component's full name. It was the kit's only abbreviated custom element and it
  was recorded nowhere, so a later pass had no way to tell it from a slip.
  Conventions §5 already required the full name; the exception is gone rather
  than legalised.
- **`--blocks-motion-scale` takes inline fallback `0` at all 13 consumption
  sites** (it was 2 at `0`, 9 at `1`). With the token layer absent there is no
  reduced-motion signal reaching the CSS at all, so identity is the only safe
  resolution — the same argument entry 11 applied to the narration meter beat,
  and the one place the general fallback rule points the other way. Recorded in
  conventions §2 and §3.
- **The inline-fallback rule is a rule, not a judgement call:** shorthands and
  geometry always, inherited properties and transitions never. callout and the
  footnote panel were the two components under-applying it; with the token layer
  simulated absent, callout now computes `padding: 16px 20px`, `border-top:
  1px solid`, `border-radius: 8px` — identical to the tokens-present rendering,
  where before it was `0` padding and `border-style: none` on three sides.
  Every fallback added is byte-equal to the token it stands in for.
- **`windowRegistry("blocks-footnote-preview/state")`.** The kit's last
  un-namespaced registry key. The registry root is a `Symbol.for()` entry shared
  with anything resolving the same symbol, so a bare key was the one a future
  module could collide with — and the collision would have silently handed the
  newcomer the existing `State` and made `footnotePreview()` return early
  believing the listeners were installed.
- **One overflow predicate.** lightbox called the shared `overflowState()` for
  the inline axis instead of writing the comparison a third time. It was the
  only copy without the documented one-pixel slack, and the slack is not
  cosmetic: measured, the drag ladder is now room 0 → no, 1 → no, 2 → yes,
  3 → yes, 200 → yes, exactly `room > 1`. Before, one raw pixel of subpixel
  overflow entered drag mode with nowhere to pan, and the `dragged` flag that
  set swallowed the first backdrop click.

### 19.5 The distribution surface is guarded

The kit's own rule — accessibility invariants are build errors, not lint
warnings — was not applied to the surface a consumer meets first. It is now:
`scripts/check-distribution.mjs` runs as a **blocking** CI step (no
`continue-on-error`, unlike Biome) and asserts that each `registry/items/<n>.json`
deep-equals its `registry.json` entry modulo `$schema`, that every `files[].path`
exists and its `type` follows the `.astro → registry:component` convention, that
every doc carries the seven §9 sections and five frontmatter keys, that llms.txt
agrees with the docs' own frontmatter, that every item's `docs` string names its
canonical doc, and that every `data-blocks-part` a component ships is described
in its doc. It runs in well under a second with no network. Proven to fail, not
merely to pass: eight injected defects, one per class, each refused with a
message naming the file and printing the fix.

Two things it deliberately does **not** check, because a guard that cries wolf
gets switched off: props tables against the Astro `Props` interfaces (reliable
only with a TypeScript parse), and the literal case of table headers (§9
specifies the column set, not its typography — the set is checked,
case-insensitively).

**The `@blocks` namespace is not hosted, and the docs now say so.** shadcn
resolves a namespaced item through a `registries` entry in the *consumer's*
`components.json`, and nothing is served for `@blocks` to point at. Rather than
print a command that cannot resolve, all 26 component docs, README's Status
section and llms.txt carry the caveat and point at the manual path; the one-time
`components.json` setup for when the registry does ship is written out in
`docs/packages/core.md`. Entry 2 stopped at "shadcn-CLI-3.0-compatible
registry"; this is the hosting half of it, recorded as pending rather than
implied. `@blocks-md/core` — the kit's only runtime dependency, declared by all
26 registry items — also gained the package doc it never had, first under
llms.txt's `## Packages`.

### 19.6 Known gaps, recorded rather than patched

- **Two of the six copy-block components still ship no markup guard.** video,
  gallery, before-after and disclosure gained `assert*Markup` (executed against
  their docs' own copy blocks: each passes the block whole and refuses a trimmed
  one with a message naming the file). **carousel** still publishes a
  hand-written HTML copy block with no guard, and **narration** still documents
  a hand-written path the same way. Until they have one, the kit's headline
  promise is true on one authoring path and false on the other for those two.
  The rule stands: a component that publishes a copy-whole block owes a guard
  for it, or the block goes.
- **footnote-preview does not close when a modal opens.** Conventions §11.3
  rule 4 is normative, and the half of it that says *do not open while a modal
  is open* is satisfied by the platform: `showModal()` makes the rest of the
  document inert, so a footnote reference outside the dialog cannot be hovered
  or focused at all. The other half — closing a panel that was **already** open
  when the dialog appeared — needs a hook the kit does not have, and the pointer
  route is protected only by accident (`onPointerDown` closes on any press
  outside a reference, and opening a lightbox is such a press; the keyboard
  route is not). Nothing visibly breaks today: Chrome paints the dialog above
  the popover and the modal's inertness keeps it unreachable. Writing the rule
  down first is deliberate — the code follows a stated contract rather than
  inventing one.
- **The block axis of the overflow predicate is still measured in lightbox**,
  with the same `> 1` slack restated and a `TODO(shared)` pointing at the
  missing `scroll-region.ts` sibling. `overflowState` answers the inline axis
  only, which is the axis its four consumers scroll.

Must not quietly undo: caching a fact about DOM a behavior does not own,
whatever the comment above the cache claims; adding a fourth document-level key
binding, a second modal top-layer surface, or a fourth document-wide writer
without adding it to conventions §11.4 and the component's doc; extending
narration's `SPACE_IS_TAKEN` role list instead of the behavioral test (the FAB's
own `role="group"` wrapper would start vetoing its own shortcut); treating a
popover as a barrier the way a modal dialog is one; letting a page-wide
enhancement strip itself page-wide when one instance is removed, or letting a
second instance fail silently; re-freezing tabs' focusability predicate, or
counting `tabindex="-1"` as being in the tab order; re-inlining the overflow
predicate or the scroll-region state machine anywhere; splitting `headingLevel`
/ `heading` / `newTab` back into per-component names, or moving the new-tab
string's leading space back into markup; giving `--blocks-motion-scale` a
non-zero inline fallback; dropping an inline fallback from a shorthand or a
geometry property; abbreviating a component's name in an element, part or token;
un-namespacing a window-registry key; and making `pnpm check:distribution`
non-blocking in CI, or narrowing it to the checks that currently pass.

## 20. shadcn-native neutral palette, the variable bridge, and RTL (2026-08-12)

The kit installs through a shadcn-compatible registry (entry 2), so the palette
it arrives with has to be the palette already on the page. A kit that lands
purple in a monochrome shadcn project reads as a foreign object no matter how
good its components are. `packages/core/src/styles/tokens.css` now ships
shadcn/ui's current default theme as its default colours, converted from the
`oklch()` they publish to the sRGB hex a browser paints. Every value in that
theme except `--destructive` has zero chroma, and every value the kit derives
from theirs keeps that, so the default palette is achromatic end to end —
R = G = B in every hex, both themes. **The violet is gone as a DEFAULT, not as
a capability:** `--blocks-accent` is still one token, still the only
declaration a themer needs, and the per-instance brand-colour contract at the
bottom of tokens.css is untouched.

### 20.1 The mapping

| kit token | shadcn variable | why |
| --- | --- | --- |
| `--blocks-bg-ground` | `--background` | the page |
| `--blocks-bg-raised` | `--card` | named after the thing the raised plane *is* |
| `--blocks-bg-row` | `--muted` | see below |
| `--blocks-ink` | `--foreground` | anchors the top of the ramp |
| `--blocks-ink-faint` | `--muted-foreground` | anchors the bottom |
| `--blocks-ink-2`, `--blocks-ink-dim` | *(not bridged)* | shadcn has no ramp steps to bridge to |
| `--blocks-accent` | `--primary` | the variable a shadcn project sets to get a brand colour |
| `--blocks-accent-on` | `--primary-foreground` | the ink shadcn designs to sit on `--primary` |
| `--blocks-rule` | `--border` | |
| `--blocks-rule-strong`, the two leaders | *(not bridged)* | see below |
| `--blocks-focus` | **deliberately not `--ring`** | §20.3 |
| `--blocks-radius-3` | `calc(var(--radius) - 2px)` | shadcn's published `md` step; 8px at their default, unchanged |

**The row plane bridges `--muted`, not `--accent`, on purpose.** By role it
should be `--accent`: that is the surface shadcn hovers with
(`hover:bg-accent`). But `--accent` is the single likeliest custom-property
name on an arbitrary site to already hold a BRAND colour — shadcn's meaning of
the word is the opposite of the common one — and a chromatic hover plane would
void every ink ratio measured against it. `--muted` carries the identical value
in every shadcn theme with none of that risk.

**The two middle ink steps do not bridge, because there is nothing to bridge
to.** shadcn's other `*-foreground` tokens are plane inks, not ramp steps:
`--card-foreground` and `--secondary-foreground` both equal `--foreground`, so
bridging there would collapse four steps into three. Each middle step is
instead the even third in oklch LIGHTNESS between the two anchored ends (light
0.145 → 0.282 → 0.419 → 0.556; dark 0.985 → 0.893 → 0.800 → 0.708), resolved to
hex and measured. Anchoring both ends is what keeps the ramp monotone under any
consumer theme.

**`--blocks-rule-strong` does not bridge `--input`.** `--input`'s role is
form-control borders, and it is IDENTICAL to `--border` in light — bridging
would collapse the kit's rule pair in one theme and hand every kit divider a
consumer's input-border colour in the other. The default takes `--input`'s dark
VALUE (white at 15%, composited over the ground) and, in light, the next step
down the same neutral ramp.

**Translucency: the kit stores the composite, the consumer keeps the alpha.**
shadcn's dark `--border` is white at 10%, which composites differently on every
plane (over the page `#232323`, over a card `#2e2e2e`, over a hovered row
`#3c3c3c`). A token cannot state a ratio for a colour whose result depends on
what is behind it — `packages/specimens/src/colour.ts` refuses one outright —
so the kit's DEFAULT is the ground-plane composite, opaque and measurable,
while a shadcn consumer's translucent `--border` flows through the bridge
unchanged and re-composites per plane exactly as they intend.

**`--blocks-radius-1` (2px) and `--blocks-radius-2` (4px) are deliberately not
bridged.** The nearest published shadcn step to 4px is `sm` at 6px — half again
as big, a material change to a rendered radius. Inventing an unpublished
`r − 6px` / `r − 8px` would tie a 2px focus-ring rounding to a token whose
default is 10px and square it off silently for anyone who sets `--radius`
small. A hairline rounding is not a scale step.

**In light, raised equals ground.** shadcn's light theme separates a card from
the page with `--border`, not with a tint (`--background` and `--card` are both
pure white), so `--blocks-bg-raised` on `--blocks-bg-ground` is 1.00:1 there;
dark keeps the tint (`#171717` on `#0a0a0a`, 1.10:1). Anything that relied on
the raised tint ALONE to be visible needs its hairline in light mode, and the
components that did now say so.

### 20.2 The bridge, and its `.dark`-mechanism caveat

Every colour with a shadcn counterpart is declared

```css
--blocks-<name>: var(<their variable>, light-dark(<light>, <dark>));
```

so a page that defines the shadcn variables paints the CONSUMER's palette, and
a page that does not paints the measured default in the fallback. A `var()`
whose fallback is a `light-dark()` is legal — a fallback is an arbitrary token
sequence, substituted before the value is parsed — and it was verified by
reading computed values in the built playground rather than assumed: with
`--background: #101820; --foreground: #f0e6d2; --primary: #0040ff` set, the kit
painted `rgb(16, 24, 32)` / `rgb(240, 230, 210)` / `rgb(0, 64, 255)`, and
removing the three returned `rgb(255, 255, 255)` / `rgb(10, 10, 10)` /
`rgb(23, 23, 23)`.

**The bridge hands over the colour AND its measurement.** The ratios recorded
in tokens.css describe the fallbacks; they are the values the kit ships and the
only ones it can measure. A consumer who redefines `--foreground` owns the
ratio that results. Opting out of any single bridge is one declaration —
redeclare the `--blocks-*` token with a plain `light-dark()` — because a
`--blocks-*` token the consumer sets is not a `var()` lookup at all.

**THE CAVEAT, and it is the one thing to get right.** The kit does NOT adopt
shadcn's `.dark` class; `color-scheme` is still its only theming mechanism
(entry 3). When the bridge is live, THEIR mechanism switches the bridged
values: Tailwind v4 toggles a `.dark` CLASS, and **a class cannot move
`color-scheme`.** So on a page whose reader has a light OS and who has switched
the site to dark, the bridged tokens go dark while everything that follows
`color-scheme` stays light — the UA's own form controls, scrollbars, spellcheck
underlines, the caret, and the `light-dark()` half of every unbridged
`--blocks-*` token, including the focus ring. Measured in the built playground
in exactly that state: `--blocks-bg-ground` computes `rgb(10, 10, 10)` and
`--blocks-focus` computes `rgb(10, 10, 10)` — a focus ring at 1:1 on its own
background, invisible. The fix is one line, and it is the line that page needs
anyway for the platform's own sake:

```css
:root { color-scheme: light }
.dark  { color-scheme: dark }
```

With it, both mechanisms flip together and nothing in the kit has to know which
one is driving. This is documented at the point of failure — in the COLOUR
header of tokens.css, in conventions §2, and in the README — because a consumer
hits it before they read a doc.

### 20.3 The focus ring: the one deliberate deviation, with its numbers

`--blocks-focus` keeps a measured neutral default, `light-dark(#0a0a0a,
#fafafa)`, and does **not** bridge `--ring`. Measured with colour.ts:

| pair | ratio | verdict |
| --- | --- | --- |
| `--blocks-focus` on ground | light 19.80:1 · dark 18.97:1 | PASS vs 3 |
| `--blocks-focus` on raised | light 19.80:1 · dark 17.18:1 | PASS vs 3 |
| `--blocks-focus` on the hover plane | light 18.16:1 · dark 14.50:1 | PASS vs 3 |
| shadcn `--ring` `#a1a1a1` on their `--background` | 2.58:1 | **FAIL vs 3** |
| shadcn `--ring` `#a1a1a1` on their hover plane | 2.37:1 | **FAIL vs 3** |
| shadcn dark `--ring` `#737373` on their `--background` | 4.18:1 | pass |
| shadcn dark `--ring` `#737373` on their hover plane | 3.19:1 | pass, barely |

A focus indicator owes 3:1 under WCAG 1.4.11, and a focus ring is the one thing
in this kit that may not be inherited into a failure. Opting in is one line, for
a consumer who has checked their own ring:

```css
:where(:root, .blocks) { --blocks-focus: var(--ring); }
```

Verified live: setting `--ring` alone leaves `--blocks-focus` at
`rgb(10, 10, 10)` / `rgb(250, 250, 250)`; adding the opt-in moves it.

### 20.4 What the components had to do: the second channel

A monochrome accent collapses distinctions that hue used to carry, and four of
them were real. The fix in every case was to strengthen the OTHER channel, never
to reintroduce a colour the palette does not have (conventions §5: meaning
always has a second channel).

- **`--blocks-ink` on `--blocks-accent` went from 2.16:1 / 2.07:1 to 1.10:1 /
  1.21:1** — the accent is now the palette's deepest ink, so ink on an accent
  fill is the same pixel. Nothing may sit on an accent fill except
  `--blocks-accent-on` (17.18:1 / 14.23:1), which was already the rule and is
  now load-bearing. narration's scrubber thumb keeps its ring for exactly this
  reason: through the ring the pairs are 19.80:1 / 17.18:1 and 17.93:1 /
  14.23:1.
- **callout's `insight` edge and `warning` edge became the same colour**
  (`--blocks-accent` vs `--blocks-ink-2` is 1.23:1 light / 1.10:1 dark). Not
  patched: the edge is the third and weakest channel, and the two that carry
  the variant — the drawing and the printed word — are what guards.ts refuses
  to build without. The distinction returns for free the moment a consumer sets
  `--primary`.
- **narration's meter and the table-of-contents' active row got BETTER**, which
  is worth recording because it is the direction nobody expects: playing vs
  stopped went 1.59:1 / 1.58:1 → 3.62:1 / 2.05:1, and ink-dim → ink is a
  2.34:1 / 1.78:1 luminance step where the old violet gave less.
- **In light mode the raised plane stopped separating** (1.00:1), so
  prose-pre, callout, narration and product-card lean on the hairline there
  instead of the fill. Recorded at each site.

### 20.5 RTL

Physical insets are gone from the kit's own CSS with exactly one exception,
re-examined rather than swept: `annotated-image`'s pin uses `left:
var(--blocks-annotated-x)`, because a coordinate on a photograph does not
mirror — verified in Chrome on the RTL fixture, where a pin authored at 30% sat
30% from the LEFT edge in both directions, the only answer that keeps it on the
pixel it names. `translate: -50%` centres on the inline axis and is symmetric,
so it needs no direction of its own. Everything else is logical properties, and
the five components whose meaning is directional (`before-after`, `disclosure`,
`carousel`, `lightbox`, `product-shelf`) carry explicit `:dir(rtl)` rules so a
caret points along the axis it moves rather than along the page.

### 20.6 The measurement, and how it was checked

Every ratio in tokens.css was recomputed from the declared values with
`packages/specimens/src/colour.ts` — the kit's own implementation, so a comment
and a specimen cannot disagree by construction. 725 two-decimal ratio claims
across `tokens.css`, `base.css` and all 29 registry stylesheets were parsed and
re-derived; the accent-scope pins were re-derived through BOTH gamut-mapping
behaviours and the lower recorded, per conventions §2 (dark floor `max(l,
0.72)`, worst case `#4B00FA` → clamp `#837DFF`, 4.57:1 on the hover plane, §13
map 5.75:1; light ceiling `min(l, 0.50)`, worst case `#00B4D8` → clamp
`#007294`, 5.02:1, §13 map 5.13:1). `packages/specimens/test/tokens-css.test.ts`
parses the ratio comments out of tokens.css and recomputes each one, so the
file cannot drift silently; four assertions in it hard-coded the old palette
and were re-derived, and four new ones were added — the bridge shape, the focus
deviation, and the 4.5:1 floor across all four inks × three planes × both
themes.

The floors hold. Every ink on every plane in both themes clears 4.5:1; the
tightest pair in the kit is `--blocks-ink-faint` on the light hover plane at
4.54:1. `--blocks-ink-faint` is also the one place the default is NOT shadcn's
value: their light `--muted-foreground` `#737373` measures 4.74:1 on the page
and **4.35:1 on the hover plane**, under the floor, so the kit ships `#707070`,
the least change that clears it on all three planes (`#717171` reaches only
4.48:1). A consumer who defines `--muted-foreground` inherits their own value
and their own 4.35:1 on a hovered row: that pairing is shadcn's, not something
the kit introduces.

### 20.7 Must not quietly undo

- **Re-chroma the defaults.** Every default hex in tokens.css is R = G = B. A
  non-zero-chroma default is a brand decision the kit does not get to make for
  a consumer, and it voids every ratio measured against the plane it lands on.
- **Bridge `--blocks-bg-row` to `--accent`** because the role matches. It is
  the one shadcn variable most likely to already hold somebody's brand colour.
- **Bridge `--blocks-focus` to `--ring`** by default. 2.58:1. The one-line
  opt-in exists for consumers who have measured their own.
- **Bridge `--blocks-ink-2` / `--blocks-ink-dim` to a `*-foreground` token.**
  They all equal `--foreground`; the ramp would collapse from four steps to
  three.
- **Bridge `--blocks-rule-strong` to `--input`**, which is identical to
  `--border` in light and is a form-control colour by role.
- **Tie `--blocks-radius-1` / `--blocks-radius-2` to `--radius`.** A negative
  `calc()` clamps to 0 and squares off a focus ring silently.
- **Adopt shadcn's `.dark` class as a kit mechanism.** `color-scheme` stays the
  only one (entry 3). The two-line reconciliation belongs on the consumer's
  page, where it also fixes their form controls.
- **Store a translucent colour as a kit default**, or record a ratio for one.
  colour.ts refuses; store the composite.
- **Reintroduce hue to recover a distinction the neutral palette collapsed.**
  Strengthen the second channel instead, and say what was measured.
- **Copy a ratio you did not compute.** The comments in tokens.css, the numbers
  in this entry and the numbers a specimen prints are three statements about
  one file; conventions §2 is what keeps them one statement.

## 21. The product card's picture plate is a mat at 4/3, not a recess at 1:1

*2026-08-12 — amends nothing; refines the paint chosen in #17 and #20.*

Three changes to `product-card`, all visual, all reversible through tokens:

**The plate's plane.** It was `--blocks-bg-ground`. Under the shadcn-derived
neutral palette (#20) that is *darker than the card* in dark (#0a0a0a behind
#171717) and *identical to it* in light (#ffffff on #ffffff) — so the picture
region read as a hole punched through the card in one theme and as nothing at
all in the other. It is now `--blocks-bg-row`, the palette's own adjacent
plane, which steps away from the card in both (1.09:1 light · 1.18:1 dark).
Decoration behind a photograph owes no contrast floor; what it owes is to look
like a surface.

**The plate's shape.** 1:1 → `4 / 3`. Cards in a row must share one shape or
the rows go ragged, and the product is never cropped, so the plate's ratio
decides how much dead plane a photograph sits in. A 3:2 image — what the web
is mostly made of — letterboxed ~50px top and bottom in a 320px square and
~11px at 4/3, and the shorter card makes a shelf read as a row of cards rather
than a row of squares. A square product now pays at the sides instead: a
trade, and the cheaper side of it. `--blocks-product-card-plate-ratio: 1`
restores the marketplace square.

**The external mark is gone.** The trailing ↗ after the host wrapped onto its
own line at card widths and added a third object to a line that is already
name + host. Nothing was lost: the link's new-tab behaviour was never carried
by the glyph — it is in the accessible name, which the mark was `aria-hidden`
from anyway.

Two consequences that had to be re-measured rather than adjusted by hand
(conventions §2): the monogram moved from `--blocks-ink-faint` to
`--blocks-ink-dim`, because faint on the lighter mat measures 4.54:1 in light
— clearing 4.5:1 with nothing left for a consumer's retheme — and the plate's
hairline fell to 1.04:1 in dark, which is kept deliberately: on screen the
plane change is the boundary, and the hairline exists for forced colours and
print, where backgrounds are dropped.

Also here, and not component-scoped: a heading now owns the gap to its own
description in the playground layout and in `@blocks-md/specimens`. The
playground's `.demo-section > h2` declared 8px under itself and never got it,
because the file's `main p` element rule puts 16px on top of every paragraph
and adjacent margins collapse to the larger — the fourth instance of the
scoped-off-the-kit problem this repo has hit. The specimen caption's own
half-step is a plain value change.

## 22. The accessibility tree is audited by machine; the screen reader is not

*2026-08-12 — implements the AT-testing track in docs/ROADMAP.md.*

`packages/a11y` is a private workspace package that drives headless Chrome
over the built playground, pushes each component through the state transitions
its docs make claims about, and reads back the computed accessibility tree
through CDP. 21 claims, all holding.

**Why a second layer exists at all.** Every "announces as" claim in this repo
is a claim about the tree the engine computes — roles through HTML-AAM, names
through accname, states from ARIA and from each element's own semantics. That
is mechanisable, and until now not one of those claims had ever been read back.
It is also where the bugs are: a state set once and never updated, a name
concatenated from the wrong nodes, a control that leaves the tree when it is
disabled.

**Why it does not touch the support matrices.** A correct tree is necessary and
not sufficient. Nothing here observes speech, order, verbosity, interruption,
browse-versus-focus mode, or a rotor. AGENTS.md's rule stands unamended: a
matrix cell stays "not yet verified" until a human runs the named pairing. What
the harness buys that human is a session spent on announcement flow instead of
on rediscovering a broken name. `docs/at-testing.md` carries the split, the
manual script, and the matrix format (dated entries, 12-month expiry).

**Two design points worth keeping.**

*Not a tree snapshot.* The obvious harness diffs a whole-page dump against a
committed file. It catches everything and is worthless: a copy edit on a demo
page rewrites the snapshot, the snapshot gets regenerated without being read,
and a real regression lands inside a hundred unreviewed lines. A check names
one element and asserts only the properties that carry a claim.

*Checks are written from the DOCS, not the source.* Both first-run failures
were the check's fault, not the component's — most instructively, the
annotated-image marker asserted as a `button` when it is a `link` on purpose
("navigation, never a toggle"). An expectation invented from what a control
looks like will contradict a component that chose its semantics deliberately,
and the harness cannot tell those two apart.

**One open finding, not fixed here.** `text-transform: uppercase` reaches the
accessible name — Chrome computes names from rendered text — so 19 names
across table-of-contents, footnote-preview, meta-list, breadcrumbs and
playground reach the platform as `ON THIS PAGE` where the source says `On this
page`. Not a WCAG failure; a real quality issue, since some screen readers
spell a run of capitals out. The three ways out all cost something (small-caps
changes the look, aria-label duplicates every string and contradicts
conventions §5, accepting it is free but permanent), so it is recorded in
docs/at-testing.md and left for a decision rather than settled quietly during
a visual-polish pass.

Also here: `check-distribution` now skips private packages when it requires a
doc under docs/packages. That requirement is about DISTRIBUTION — a package
doc is what an agent reads before installing something — and a package that is
never published has no install to describe.

## 23. The audit covers every component, and audits its own coverage

*2026-08-12 — extends #22.*

47 claims, 26 of 26 components, all holding. Coverage is asserted against
`docs/components/*.md`: a component added without a check fails the run.
A suite that reports only on what it happens to cover is exactly how something
ships unaudited with everything green.

Checks are written from each doc's `a11y_summary` — that frontmatter line is
the component's own promise, so a check written from it tests the claim rather
than restating the implementation.

**Three corrections came out of extending it, and all three were the
harness's.**

*`ignored` is not `hidden`, and conflating them was a real bug.* The first
version reported any node Chrome marked `ignored` as "a screen reader cannot
reach it", which flagged correct markup — including a plain `<p>` — as broken.
Chrome marks ordinary containers as ignored with the reason `uninteresting`,
meaning only that it minted no separate object; their text still reaches AT
through StaticText children. Genuine unreachability is a different reason set
(`ariaHiddenElement`, `notRendered`, `presentationalRole`, …). The two are now
separate, and any earlier dump reading that said "IGNORED" needs re-reading
with that correction.

*`aria-current` is a structural blind spot.* No CDP call serialises it —
verified against a control page where `aria-pressed` on an adjacent button
comes back fine and `aria-current` on a link comes back not at all. Chrome
computes it and screen readers announce it; the tree channel cannot see it.
Claims resting on it (breadcrumbs' current page, the TOC's current row) are
checked through a separate MARKUP assertion channel, and every such check says
so in its own claim text — a green run there proves the attribute is authored,
not that the engine exposed it.

*Two selector mistakes worth naming.* `:first-of-type` matches every element
that is first of its type among its own siblings, not the first on the page,
so a call-to-action check silently counted nine cards' controls at once. And
the first `prose-link` on its demo page is an internal one, which correctly
carries no new-tab announcement — the claim was about the opt-in external.

Added alongside: a `count` assertion, because the failure a "one row and only
one row carries aria-current" claim exists to prevent is TWO, and no
single-element assertion can see it.

## 24. The kit's micro labels are no longer uppercase

*2026-08-12 — resolves the open finding in #22; adds a guard.*

`text-transform: uppercase` moves to `--blocks-label-transform`, default
`none`, across the ten component stylesheets that used it (eleven declarations — footnote-preview carried two). Two guards hold it:
`check-distribution` refuses a raw `text-transform` declaration in registry
CSS, and the audit sweeps every demo page for a name that differs from its
source by case alone.

**The declaration was never purely visual.** Chrome computes accessible names
AND StaticText runs from RENDERED text, so a label whose source says "Note"
reached the platform as "NOTE" and a breadcrumb reading "Instrument landing
systems" reached it as "INSTRUMENT LANDING SYSTEMS".

**The repo asserted the opposite, in four places** — callout.css,
docs/components/callout.md, the callout demo page, and the doc's prose all
said the transform was cosmetic and that "screen readers announce a word, not
initials". Confident, plausible, repeated, and false. All four are corrected.
Nothing except reading the tree back would have caught it.

**Why this way and not the alternatives.** Nothing here is a WCAG failure, so
it is a quality decision, and it went this way because both sides point the
same direction: some screen readers treat a short run of capitals as an
initialism (VoiceOver spelling "ROLE" as R-O-L-E is the concrete risk), and
all-caps flattens word shape — the cue dyslexic and low-vision readers rely on
most — stacked here on 11px type. Removing it helps sighted readers and AT at
once, which is what makes it a fix rather than a trade.

Both workarounds fail. `aria-label` cannot rename a StaticText run, so it could
never have covered callout's "NOTE" or before/after's "BEFORE".
`font-variant-caps: all-small-caps` keeps the name intact but renders SMALLER
than the uppercase it replaces at 11px, with synthesised glyphs in a system
stack — worse type to fix a name. What actually carried "this is a label" was
never the capitals: it is --blocks-tracking-micro, the weight, and the dim ink,
all of which stay.

**Two corrections to how the finding was first reported.** The first
measurement said 19 names in 5 components; that was `casing.ts` inspecting only
elements that HAVE an accessible name, and the leak also hits StaticText runs
(verified with a control page). And the playground was listed as `Html` →
`HTML`, which was simply wrong — its labels are authored `HTML`, `CSS`,
`JavaScript`, correct initialisms that an all-caps heuristic flagged and that
went into the findings table without the source being checked. A tool's silence
is not evidence, and neither is its noise.

**A guard that never fires is not a guard.** The casing check was first
inserted after check-distribution's success exit, so it was dead code and
passed a deliberately broken file. Found by breaking a file on purpose and
expecting a failure. Every guard added here should be proved that way.

## 25. One disclosure per shelf, beneath the row; cards are as tall as they are

*2026-08-14 — amends #17 and the shelf half of #21.*

Three changes to `product-shelf`, and a guard that makes the old state
unbuildable.

**The disclosure is printed once, for the row, beneath it.** It could already
be — the `disclosure` prop existed — but the demo and the docs both argued
*against* using it, on the grounds that a reader arriving at the fourth card
never saw a line at the top. The result was six copies of one sentence, which
is not six times the diligence: it is the noise that stops a disclosure being
read. It also made the row ragged, because three lines of disclosure push a
card's picture down while an undisclosed card's starts at the top.
`disclosurePlacement` keeps `"above"` available for anyone who wants the
stricter reading of "clear and conspicuous"; the default is `"below"`, which
is the shape most editorial shelves take. Either way it is one line, touching
the row, in reading order, at reading size — the thing that would make this a
real defect is fine print, and neither placement is that.

**Two disclosures around one row is now a build error.** Not because
repetition is untidy, but because it is ambiguous: a reader meeting two
sentences cannot tell which covers which link. And a card whose relationship
needs its OWN sentence is a card the shelf's sentence does not cover — in
which case the shelf should not be claiming the row. Either way the fix is a
decision, not a mute switch, which is why it fails rather than hides one.

**Cards are as tall as their content.** The track was `align-items: stretch`
with the card's facts on `margin-block-start: auto`, so a card with no reason
and no price showed a third of a card's worth of empty plane above a price
pinned to the floor. `cardHeight="equal"` restores it for a row where every
card really does have a price and lining them up is worth the holes; it also
sets the facts push itself, so the two halves of "equal" stay together.

**The guard's first version silently passed.** It keyed on
`data-blocks-disclosed-by="self"`, and the card stamps that attribute only for
`"shelf"` — the self case is unmarked. So the check matched nothing and a
deliberately broken page built clean. It keys on the printed
`product-card-disclosure` element now, which is what the guard is actually
about. Found the same way as the casing guard in #24: by breaking a file on
purpose and expecting a failure. That is now twice, and it is the standard.

## 26. Equal-height shelf cards by default, `hug` to opt out

*2026-08-14 — amends #25, which had this backwards.*

#25 made shelf cards content-height by default, on the grounds that a card
with no price should not reserve space for one. That fixed the wrong half of
the problem. A row of equal cards is what reads as a SET; ragged bottoms look
like a mistake before they look like a choice, and #25 shipped a shelf whose
cards were 282, 307, 326 and 339 tall side by side.

What actually made the original ugly was not the stretch — it was the stretch
PAIRED with `margin-block-start: auto` on the card's facts, which pinned every
price to its card's floor. A card with no reason and no price then showed a
third of a card's worth of empty plane between its name and its price: a hole
in the MIDDLE of the card. Separate the two and the stretch is fine, because
the height a stretched card gains becomes trailing space BELOW its last fact,
where it reads as ordinary card padding.

So: stretch is the default, the facts push is a token
(`--blocks-product-card-facts-push`) defaulting to nothing, and `hug` turns
the stretch off for a row of deliberately uneven entries. Aligned prices are
still available for a uniform row — they are just no longer the thing that
draws holes in a row that is not.

**A 4px stagger was hiding in the same measurement, and it was the fifth
instance of a pattern this repo has now documented five times.** The
playground's `main li + li { margin-block-start: 4px }` had no `blocks-`
exclusion, unlike the `ul`/`ol` rule directly above it, so every card after
the first in a shelf sat 4px lower than its neighbour. It surfaced only
because a stretched card measured 4px shorter than its own track — small
enough to read as a rendering artefact rather than a bug. Every kit component
whose parts are list items was exposed: link-list, meta-list, the footnote
list, the table of contents.

That is unlayered app element CSS reaching inside a kit component for the
fifth time (DECISIONS 3's cascade contract working as designed, and as
documented). The consumer guidance is no longer sufficient as prose: the next
component that uses list items will hit it again.

## 27. The card prints no disclosure; it names where its disclosure lives

*2026-08-14 — supersedes the card half of #17 and retires the guard added in #25.*

`<ProductCard>` no longer renders a disclosure sentence. `disclosedBy` is now
`"shelf" | "description"` and is **required whenever `relationship` is set** —
a build error to omit.

**Why it went.** The sentence was rendered first, above the picture, and a
shelf of them read as a stack of legal banners with products underneath rather
than a shelf of recommendations. It also made the row ragged: a disclosed
card's plate started three lines below an undisclosed one's. The FTC-style
requirement is proximity and unavoidability, and both surviving placements
meet it — a line touching the row (the shelf's), or the author's own words in
the card's description. Neither is fine print; both are adjacent, in reading
order, at reading size.

**What is refused is silence.** A card declaring a material connection and
naming no home for the disclosure fails the build. That is the whole point of
the feature and it is stronger than before, because the author now has to make
an explicit statement rather than accept a default sentence they may never
have read.

**Both values are typed claims, and that is stated rather than implied.**
`"shelf"` is half-checkable: ProductShelf scans its own rendered slot and
refuses to build when a member points at a disclosure it does not have. What
nothing catches is a lone card claiming shelf coverage with no shelf anywhere
— Astro has no context API, and the card's guard runs before any shelf has
seen it. `"description"` cannot be checked at all: no build can read a
sentence and tell whether it discloses anything. Both are therefore claims of
exactly the kind `<Video>`'s `silent` is (DECISIONS 12) — deliberate,
unverifiable, a real defect when false.

**#25's singular-disclosure guard is deleted, not weakened.** It refused a
shelf that printed a disclosure while its cards printed theirs. Cards cannot
print one any more, so the state it guarded is now unreachable and the guard
was dead code that would have passed forever.

**The name no longer underlines on hover when the whole card is the target.**
An underline under one word points at the heading while the hit area is the
card, so it reads as though the heading alone were pressable. It is kept for
`wholeCard={false}`, where the name really is the only target. The card's
hover response grew a second channel to replace it: the body moves to
`--blocks-bg-row`, 1.09:1 light · 1.18:1 dark against the card — the border
step alone is quiet by design and the lift is removed under reduced motion, so
without it a whole-card hover would have had almost nothing. Focus is
untouched: base.css draws the `:focus-visible` outline, which never depended
on the underline.

**The audit caught its own stale claim.** `packages/a11y` asserted "the
affiliate disclosure is attached to the link as its description", which this
change made false, and the suite failed on the first run afterwards. That is
the coverage guard from #23 doing exactly what it was built for.

Also found: `check-distribution` verifies every emitted `data-blocks-part`
appears in its doc's anatomy tree, but NOT that every anatomy entry still
exists in the component. The doc listed `product-card-disclosure` after the
element was gone and the guard stayed green. Not fixed here — the file is
being edited by another change in flight — but it is the same one-way-check
weakness that let the casing claims drift in #24.

## 28. core compiles too; the CSS still ships as authored (amends #9)

*2026-08-14 — amends #9's sideEffects paths and #18's "core ships source".*

`@blocks-md/core` had a `check` script and no `build`. Its exports map pointed
at `src/`, which meant the published package would have handed every consumer
raw TypeScript and asked their toolchain to compile a dependency. It now
compiles to `dist/` on the rehype/remark pattern — `tsconfig.build.json`,
`declaration`, `declarationMap`, `sourceMap`, `.ts` specifiers rewritten to
`.js` on emit — and the behaviors subpath exports `{types, default}` pointing
at `./dist/behaviors/*.d.ts` and `*.js`.

**Why, given the consumers really are bundlers.** That was the argument for
shipping source, and it confuses two different things: a bundler being present
with a bundler being *configured to transpile a dependency*. Vite does;
webpack's ts-loader and Next.js exclude `node_modules` by default. Worse, it
left everything that reads types **without** compiling — an editor resolving
the installed package, `tsc` over a consumer's own project, `astro check` —
nothing to read but source it may not be set up for. Compiling costs one
script and removes the whole class.

**The CSS did not move, and that is deliberate.** `tsc` has no opinion about
stylesheets, so copying them into `dist/` would have meant a bespoke copy step
for zero gain. The three stylesheet subpaths still resolve to
`./src/styles/*.css`, byte-identical to before, and `files` still ships `src/`
— which is needed anyway, because that is where the declaration and source
maps resolve to. Verified through Node's own resolver against the real exports
map: the three CSS paths land in `src/`, the behaviors in `dist/`.

**#9's list now names emitted files.** `sideEffects` has to name what the
bundler resolves, so its thirteen entries moved from `./src/behaviors/x.ts` to
`./dist/behaviors/x.js`. The rule #9 left behind is unchanged and so is its
failure mode — silent, and it looks like a component that ships no script.

**A guard, because the map is a wildcard.** `packages/core/scripts/check-dist.mjs`
runs as the second half of the build. It expands `./behaviors/*` against the
modules on disk and fails if any promised `.js` or `.d.ts` is missing; it
re-derives the side-effect set by finding `customElements.define` in each
source (block comments stripped first — every behavior discusses its own
registration in prose) and fails in **both** directions, a registering module
absent from the list and a listed module that registers nothing. Proved by
breaking things on purpose and expecting failures — a deleted `dist/tabs.js`,
a dropped `tabs` entry, an invented `footnote-preview` entry — as #24 and #25
established. It is a build error, not a lint warning (conventions §8).

**CI built nothing, and that was already broken.** Neither workflow ran
`pnpm build`, so nothing proved the published artefact compiles — `pnpm check`
is `noEmit`. It was also latently broken *before* core changed: `dist/` is
gitignored, so on a clean checkout the playground could not resolve
`@blocks-md/rehype` (Rolldown resolve error) and `pnpm check` reported
ts(2307) for `@blocks-md/remark`; both steps passed locally only because an
earlier `pnpm build` had left a `dist/` behind. `pnpm build` now runs first in
`ci.yml`, and `release.yml`'s build moved ahead of its typecheck for the same
reason.

Must not quietly undo: pointing a behaviors subpath back at `src/`; copying
the stylesheets into `dist/` (or repointing the CSS subpaths) without the copy
step and the guard to match; dropping `src` from `files`, which orphans every
`.d.ts.map` and takes the CSS with it; removing the `types` condition, which
is the half that fixes editors; running `pnpm check` before `pnpm build` in
either workflow.

## 29. Every publishable package emitted unresolvable type imports

*2026-08-14 — found by the guard added in #28, fixed here.*

All four packages shipped `.d.ts` files importing `./name.ts`. **66
specifiers across core, rehype, remark and specimens**, every one of which
would have failed a consumer's typecheck: resolving a `.ts` specifier needs
`allowImportingTsExtensions`, which itself requires `noEmit` or
`emitDeclarationOnly`, so most consumers cannot enable it.

**Why it existed, and why the obvious fix is wrong.** Sources import each
other as `./scroll-region.ts` on purpose — the tests, the accessibility
harness and the ratio audit all run the TypeScript directly under
`node --experimental-strip-types`, which resolves the specifier literally, so
the canonical `./scroll-region.js` convention is unavailable here.
`rewriteRelativeImportExtensions` handles the JS emit correctly; it does not
rewrite declaration output. `scripts/fix-dts-specifiers.mjs` now runs in every
build and rewrites the emit rather than the source.

**Nothing could have caught it.** tsc is happy, biome is happy, `pnpm check`
is happy, and the playground resolves core through source rather than through
the exports map. It surfaced only when a guard started reading emitted
specifiers back — which is the general lesson: every check in this repo asked
whether a promised file EXISTS, and none of them opened one.

Section 6 of `check-distribution.mjs` now reads them, for every package.

### The adversarial pass earned its cost

Five of six areas came back `works: false`, with three `breaks-publish`
findings. All three were real and all three are fixed here:

**The exports guard passed two classes of broken export.** It inferred a
source path from a target (strip outDir, swap the extension, prepend rootDir)
and checked THAT existed, because `check:distribution` once ran in a CI that
never built. So it ignored the build config's include/exclude — an export into
`dist/` passed whenever a same-named source existed anywhere under rootDir,
even when the build was configured to skip it — and its extension mapping did
the opposite of its own comment, passing a `dist/*.css` target on finding the
source when tsc copies nothing. CI now builds before the guard runs, so the
indirection is deleted and the check reads the file the consumer resolves.
Both cases proved by construction.

**`check-dist.mjs` never opened a file.** It verified that every promised
emit existed and that side effects were declared, and passed a `dist` whose
modules imported each other extensionlessly. That check now lives in
check-distribution, once, for all four packages — two copies of one rule
drift.

**CI would have failed on every run.** The Biome step was made blocking while
`pnpm lint` exited 1 — not on the 249 Astro false positives, which are
warnings, but on three formatter diffs and a `biome.json` schema pinned two
minor versions behind the CLI. Migrated and formatted; `pnpm lint` exits 0.

Also fixed: two DECISIONS entries were both numbered 26 — an agent appended
while entries 26 and 27 were being committed with those numbers in their
commit messages, so the uncommitted one moved to 28. And the tracked dangling
symlink `node` → a local scratchpad path is deleted; it would have gone public
on the first push and, latterly, was one of the things failing lint.

## 30. Frameworks are separated by registry, not by item name

*2026-08-14 — corrects the React-skins mechanic in docs/ROADMAP.md.*

The roadmap said a React skin would make "the registry item grow a second
files set". That is not implementable: a shadcn registry item has ONE `files`
array and the CLI installs all of it, so `npx shadcn add @blocks/tabs` would
drop the Astro *and* the React skin into the same project.

The apparent fix — `tabs` and `tabs-react` — is the trap. It works perfectly
on the day it is added and is permanent the day after: an item name is the
install command a reader types and the folder their files land in, so renaming
one once anybody has installed it is a breaking change to their working tree.
It would also quietly break the one-item-per-doc mapping this repo asserts (26
items against 26 component docs, with no `tabs-react.md` to pair with).

**So: one registry per framework, bare item names in each.** `registry.json`
and `registry-react.json`, namespaced by the consumer as `@blocks` and
`@blocks-react`, both carrying an item called `tabs`. The install target
`src/components/blocks/<name>/` is unchanged and shared — `Tabs.astro` and
`Tabs.tsx` do not collide, so an Astro project using React islands gets both
side by side in one folder.

Nothing needs renaming today. What was missing is the thing that keeps it true
when the React wave lands, so `check-distribution` now refuses an item name
carrying a framework suffix.

**That guard was written where it could never run**, below the `continue` for
a missing item file — and a suffixed item arrives with exactly that kind of
company, so the first thing it trips is another rule that bails out. Found by
adding a `tabs-react` on purpose and watching four other guards fire while
this one stayed silent. It is first in the loop now. Third time this session a
guard has been proved by breaking something rather than by reading it, and the
second where reading it would have been wrong.

### The publish invariants are enforced now

`check-distribution` section 7 refuses a public package missing any of
description, license, repository, homepage, bugs, author or keywords, and
refuses a `license` claim with no LICENSE file — or one on disk that `files[]`
does not pack, which publishes the same nothing. `repository` is load bearing
rather than decorative: npm requires it for provenance, and release.yml sets
`NPM_CONFIG_PROVENANCE=true`, so a manifest without it fails the publish
rather than going unsigned.

Also cleared: the personal email is out of `author` in all four manifests (a
published manifest is permanently public and scraped; name and URL identify
the author, the address only adds something to harvest); `files[]` no longer
drifts between packages; release.yml's activation checklist no longer tells a
reader to add a changesets CLI that is already there.

**`changeset status` runs in CI, conditionally, and the condition is the
point.** It catches a changeset naming a package that does not exist or is
private — which the file format accepts and which otherwise only detonates in
release.yml, after a merge, on a workflow nobody is watching. Run
unconditionally it ALSO fails when a package changed and no changeset was
written, which is the policy "every PR touching a package must declare a
release". That is a real policy with real friction and it is the author's to
choose, not a side effect of wanting malformed changesets caught. The `if` is
one line to delete.

## 31. The docs were brought back into agreement with the code, and the pass that did it was wrong 45 times

*2026-08-14 — the last thing before a first publish.*

Five lanes rewrote every documentation surface against the code. **All five
came back inaccurate from their verifiers**, with 45 findings between them.
That ratio is the entry: a documentation pass is the single easiest place to
produce confident, plausible, false text, because nothing executes it.

**The instructive failure is fabrication, not staleness.** The before/after
lane wrote — in a stylesheet comment and again in a component doc — that the
badges were uppercased "until the accessibility-tree audit read the badge back
as BEFORE". The badges are `aria-hidden`. They were never in the accessibility
tree; the audit could not have seen them, and the leak that motivated
DECISIONS 24 does not reach them. The change was still right, for the other
half of that argument (all-caps flattens word shape at 11px), but the reason
given was invented to fit. Both places now say what is true.

Nearly as bad, `docs/components/tabs.md` gained a theming sample recommending
`text-transform: uppercase` on `[data-blocks-part="tabs-tab"]`. A tab's
accessible name IS its text content, so that sample reintroduces the exact
defect 24 removed, in the doc that teaches people to theme.

**My own errors, propagated.** "Eleven components" appeared in DECISIONS 24,
tokens.css and check-distribution — it is eleven DECLARATIONS across ten
component stylesheets (footnote-preview had two). DECISIONS 29 and
fix-dts-specifiers.mjs both cited "section 5" for the emitted-specifier check,
which is section 6. And section 6's own header still described the
source-inference logic I had deleted from its body one commit earlier — the
description outlived the code, in a file whose whole purpose is catching that.

Worth recording that a verifier was wrong too: it reported twelve declarations
across ten stylesheets. `git show 445aa49` has eleven. Adversarial review is
not an oracle; it is another draft to check.

**Defects the pass surfaced in code, now fixed.** `ProductCardInput.disclosedBy`
was still typed `"self" | "shelf"` while the skin passes `"shelf" |
"description"` — dormant here because `astro check` does not typecheck
`registry/`, and TS2322 for any consumer typechecking their installed copy.
`assertShelfCoverage` printed advice that cannot be followed ("drop
disclosedBy from the card so it prints its own" — cards print nothing now, and
dropping it is itself a build error). The registry `docs` strings for both
product components — the payload the shadcn MCP server hands an agent at
install time — still described the removed per-card disclosure, one of them
instructing the reader to do the exact opposite of DECISIONS 25.

**Still open, deliberately.** `assertProductCardMarkup` enforces the pre-27
contract on the hand-written markdown path — a marked card must print its own
sentence, `aria-describedby`-associated — while the component prints none and
`product-card.css` no longer styles that element. The two paths genuinely
disagree and the fix is a decision, not an edit: either the guard moves to a
`data-blocks-disclosed-by` check, or the CSS comes back. Recorded here rather
than settled quietly at the end of a long day.

## 32. The markdown path keeps the stricter disclosure contract, and gets the shelf

*2026-08-14 — closes the divergence #31 left open.*

`<ProductCard>` prints no disclosure; `assertProductCardMarkup` still requires
a hand-written card to carry one. Those two are not aligned, and they are not
going to be.

**The paths differ in what can be CHECKED, and that is the whole argument.**
The component path has a prop the author must consciously write, so omitting
it is a build error, and the shelf independently scans its own rendered slot
for members pointing at it. The markdown path has no props, no enclosing
component, and no context API. Moving it to a `data-blocks-disclosed-by` check
alone would mean verifying an attribute that asserts the author did the right
thing — which verifies nothing, on the one path where a real sentence IS
checkable: present, before the link, reachable, `aria-describedby`-associated.
Aligning them would be consistency for its own sake, bought by deleting the
only enforcement available there.

**The missing CSS was a plain bug, not a position.** `.blocks-product-card__disclosure`
went out with the renderer in #27 while a guard two files away still demanded
the element, so the markdown path required markup the kit did not style. The
rule is back, and its comment says why it matches nothing for component users.
That costs a few hundred bytes of unused CSS in a consumer's bundle, which is
the right side of the trade against an unenforceable disclosure.

**A hand-written shelf can now carry the sentence once**, with the same
attribute the component stamps — and here the claim is VERIFIED rather than
typed, which makes this the stronger of the two paths. The guard holds the
whole document as one string, so it checks that the shelf a card sits in
really prints a sentence. Six hand-written cards previously owed six copies:
the exact noise #25 removed from the component path and left behind here.

**The first implementation leaked, in the way index arithmetic over a string
always leaks.** It bounded a shelf by the next shelf ROOT rather than by its
closing tag, so a standalone card sitting AFTER a disclosed shelf inherited
that shelf's sentence — a paid link disclosed by a sentence belonging to a
different component. There was no next root, so the span ran to the end of the
document and swallowed it. Caught by writing that case and expecting a
refusal, not by reading the code back.

`registry/test/` exists now for this: eight cases, and the two that matter are
the leaks. `registry` gained a `test` script, so `pnpm test` covers it.
