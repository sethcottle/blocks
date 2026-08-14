# blocks — Roadmap

**Living document.** Started 2026-08-10; update it whenever a wave ships or the
plan changes. This roadmap **complements DECISIONS.md and never overrides it** —
if a plan here conflicts with a founding decision, the decision wins until a new
DECISIONS entry says otherwise. Every component listed here still ships only at
the conventions.md §10 definition of done; nothing in this file relaxes that.

**Provenance.** Standout scores (1–5: how rare × how well-executed the source
is), effort ratings, and every gap list below come from the 2026-08 per-file
extraction audits of the source site (`/Users/seth/Documents/GitHub/seth-future`)
plus two research passes (competitive landscape, AI-native distribution). The
gap lists are reproduced here as extraction requirements so this document
stands alone. Effort scale, calibrated against the tabs extraction (medium ≈
the shipped `registry/src/astro/tabs/` + `packages/core/src/behaviors/tabs.ts`
work): **low** = a focused day or two, **medium** = roughly a week including
docs/guards/playground page, **high** = multi-week, usually because a subsystem
travels with it.

**The two steers this roadmap encodes:**

1. **Media components grow beyond the source.** The source site built exactly
   what one site needed. The kit's media wave deliberately ships *more* layout
   options, styles, and variants than seth-future ever had — expansion specs
   are written into Wave 2 below. Expansion never relaxes an invariant: the
   no-autoplay policy, served-HTML completeness, and enforced captions are
   non-negotiable regardless of how many variants exist.
2. **Wildly AI-native, bleeding-edge modern.** Every component's knowledge is
   written once (the canonical doc, conventions §9) and projected into the
   registry, llms.txt, MCP, and agent skills. CSS is modern-baseline-first
   (`light-dark()`, `@layer`, `hidden="until-found"`, Popover API, native
   `<dialog>`, oklch) with degradation documented, not implied. New platform
   features (e.g. CSS carousel `::scroll-marker`/`::scroll-button`) are tracked
   as enhancement layers and adopted only when semantics survive.

---

## Scoreboard

| Component | Wave | Standout | Effort | Status |
|---|---|---|---|---|
| tabs | 0 | 3 | medium | **shipped** |
| disclosure | 0 | 2 | low | **shipped** |
| callout | 0 | 3 | low | **shipped** |
| footnote-preview | 0 | 5 | medium | **shipped** |
| narration | 0 | — (audit pending) | medium (est.) | **shipped** |
| annotated-image | 1 | 5 | medium | **shipped** |
| before-after | 1 | 4 | medium | **shipped** |
| outcome | 1 | 5 | low | **shipped** |
| playground | 1 | 5 | high | **shipped** |
| figure | 2 | 4 | medium | **shipped** |
| gallery | 2 | 1 (source) | low | **shipped** |
| lightbox | 2 | 4 | medium | **shipped** |
| carousel | 2 | 4 | high | **shipped** |
| video | 2 | 4 | medium | **shipped** |
| embed-facade (+ adapters) | 2 | 5 (Figma) / 4 (YouTube) | high | **shipped** (YouTube, Vimeo, Loom, CodePen, Maps, Figma, generic iframe) |
| table-of-contents | 3 | 3 | medium | **shipped** |
| breadcrumbs | 3 | 1 | low | **shipped** |
| page-nav | 3 | 2 | low | **shipped** |
| pull-quote | 3 | 3 | low | **shipped** |
| meta-list | 3 | 2 | medium | **shipped** |
| link-list | 3 | 2 | medium | **shipped** |
| prose hardening (table/pre/link) | 3 | 1–3 | low–medium | **shipped** |
| call-to-action | 3.5 | — | low–medium | **shipped** |
| product-card | 3.5 | — | medium | **shipped** |
| product-shelf | 3.5 | — | medium | **shipped** |
| subscribe | 3.5 | — | medium | **shipped** |
| @blocks-md/rehype | 4 | — (moat) | high | **shipped** (5 plugins) |
| @blocks-md/remark | 4 | — (moat) | medium | **shipped** (5 directives, 9 lint rules) |
| colour-ramp | 4 | 5 | high | **shipped** |
| type-scale | 4 | 4 | medium | **shipped** |
| spacing-scale | 4 | 3 | medium | **shipped** |
| backlog (shelf, index-row, hint, filter-list, reveal, …) | — | 1–4 | varies | unscheduled |

---

## Wave 0 — Shipped and in flight

The v0.1 wedge: the familiar on-ramp (tabs, disclosure, callout) plus the first
zero-incumbent component (footnote-preview), with narration landing next. Per
the landscape research, footnote previews and narration players have **no
accessible open-source incumbent anywhere** — they are the components that give
the kit a category, so one of each ships in the first wave.

### Shipped

- **tabs** — extraction decisions recorded in DECISIONS #8 (until-found panels,
  kit-owned flow, forced-colors `SelectedItem` mark). The audit's find-in-page
  gap and the missing forced-colors block were both closed in extraction.
- **disclosure** — native `<details>`/`<summary>`, zero JS.
- **callout** — three-channel variant signalling (icon + printed word + border
  weight), roleless by documented reasoning.
- **footnote-preview** — extraction decisions in DECISIONS #7 (hidden-text
  names over `aria-label`, guarded `showPopover`, panel-scroll exemption).

**Post-ship enhancements carried from the audits** (small, schedule
opportunistically, each is its own registry/doc update):

- disclosure: optional heading wrapper for the summary (FAQ pages currently
  contribute nothing to the heading rotor — audit gap), `name` attribute
  exclusive-accordion grouping (audit: "a likely kit request"), rich summary
  content on the component path (source API was string-only).
- footnote-preview: reposition the open panel on resize (audit: scroll closes
  it, resize doesn't); document that the preview panel is pointer-scroll-only
  and keyboard users follow the link (audit note → doc, not code).
- callout: consumer-defined variant record (icon + word travel in one entry so
  they cannot disagree — the audit's extractable invariant, opened up as API).

### In flight

- **narration** — the "listen to this article" player. Zero accessible
  incumbents (landscape research; part of DECISIONS #1's category claim).
  Source material exists in seth-future (the styling audit's token inventory
  records its knobs: `--narration-ring-offset`, `--narration-progress`) but
  **it was not in any audit's file list — run the same per-component audit
  before merge** and record extraction decisions in DECISIONS. Known
  requirements regardless of audit: native `<audio>` as the served base (a
  real player or a plain link with JS off), transcript pattern documented
  (research: transcript patterns for narration players are one of the
  editorial-specific write-ups no competitor has), strings object, Media
  Session metadata as enhancement.

---

## Wave 1 — Zero-incumbent flagships

**Rationale:** lead with components that have no comparison point (research:
"'another accessible carousel' invites comparison with Embla; 'Wikipedia-style
footnote previews for your MDX blog, screen-reader tested' has no comparison
point"). All four scored 4–5 in the audits. This wave is the 0.2 release
headline.

### annotated-image — standout 5, effort medium

Source: `AnnotatedImage.astro`, `AnnotationRuntime.astro`, `annotated.css`,
`annotation-guards.ts` (seth-future `src/components/content/`).

The rarest pattern in the audit set: numbered callout discs that are a spatial
index into a real ordered list, working end-to-end with zero JS (markers are
fragment links; names by `aria-labelledby` reference; numbering by CSS counter
so it cannot disagree with the `<ol>`).

Extraction requirements (audit gaps → must-fix):

- **Add the missing `@media (forced-colors: active)` block.** The audit found
  the current/hover marker state is accent background + scale; under forced
  colors plus reduced motion together, the current-marker state becomes
  visually undetectable. (Conventions §1.5 makes this a build requirement
  anyway.)
- **Resolve the plain-text note-body constraint.** Note bodies are the markers'
  accessible names, so rich bodies (links, `<code>`) are impossible on the
  component path. Kit answer: plain-text default kept, plus an opt-in mode
  where markers get "Note N"-style hidden-text names (strings object) so
  bodies can carry markup — document the naming trade in the doc's
  Anti-patterns section.
- Reverse (note → marker) pointerover highlight has no touch story — audit
  judged acceptable since the forward direction covers it; document it.
- House-pattern ports: prose.css specificity counter-rules must **not** port
  (cascade layers replace them); guards take a display path (DECISIONS #7
  pattern); window-keyed runtime + custom element; offer a dev-mode DOM guard
  as the non-Astro alternative to source-scanning guards (audit suggestion).

Planned expansions beyond source:

- Marker glyph variants (numbers, letters, plain dots) via strings + tokens.
- Wide-viewport "notes beside image" layout mode (source only stacks below).
- Optional leader-line variant connecting disc to note at wide widths.
- Hand-authored-HTML authoring path with the same runtime validation.

### before-after — standout 4, effort medium

Source: `BeforeAfter.astro`, `before-after.css`.

The range-input-as-hit-area architecture (transparent full-size thumb as grab
target, handle drawn separately, one custom property driving clip and handle so
they cannot drift) — the audit calls it the best-practice implementation of a
comparison slider and rare.

Extraction requirements (audit gaps):

- **Custom element re-init.** Source uses module-scope init with no
  `astro:page-load` re-run — the exact ClientRouter hole tabs' runtime
  documents. Conventions §5 standardizes on custom elements; do that here.
- **Strings object** for state names and valuetext grammar ("Before", "After",
  "only", the `%` composition) with translator-controlled word order.
- Decouple the hard figures.css dependency (audit: bleed sizing silently broke
  without it) and replace the Icon.astro knob carets with inline SVG.
- Keep verbatim: server-rendered `aria-valuetext`, paint-only clipping (both
  alts stay in the tree), `[data-ba-ready]` gating, zero animation at any
  setting (documented reason: an eased divider lags the finger), 44px grab
  target arithmetic, forced-colors seam/knob/badges block, pageshow repaint.

Planned expansions beyond source:

- **Vertical divider variant** (audit: horizontal-only).
- Arbitrary-content panes (two rendered DOM subtrees, not just images — e.g.
  before/after of a themed component) as a stretch goal once the image form
  ships; same range-input core.
- Configurable initial position and step size; RTL verification in the AT
  program.

### outcome — standout 5, effort low

Source: `Outcome.astro` + its editorial.css section + `assertOutcome` in
`editorial-guards.ts`.

"No mainstream kit ships a stat component whose API makes the baseline
mandatory and whose accessibility model is 'one honest sentence, hierarchy
painted on top'" (audit). Cheapest 5/5 in the set.

Extraction requirements:

- The audit found **no material gaps** — port faithfully: one `<p>` of
  continuous text with real punctuation, required `basis` prop as a build
  error, refusal of trailing punctuation in props, the measured space span
  between value and claim (block boundary ≠ word boundary to AT), **no tone
  variants** (keeps green-good/red-bad color-only signalling structurally
  impossible).
- Token map onto `--blocks-*`; flow interop becomes a `margin-block` knob per
  the tabs precedent (DECISIONS #8 — a kit cannot name the consumer's flow
  system).
- Carry the audit's design test into the doc: restyle to plain prose and it
  must still read as a sentence.

Planned expansions beyond source:

- `outcome-group`: a row of outcomes sharing one stated basis (still one
  honest sentence each; the shared basis is real text, once).
- Inline variant for mid-paragraph figures.
- Optional footnote reference into footnote-preview for the basis.

### playground — standout 5, effort high

Source: `Playground.astro`, `playground.css`, `playground-guards.ts`, and the
four `lib/playground-*.ts` modules (mount/editor/picker/document).

"No mainstream kit ships a zero-dependency, sandbox-sealed, no-build code
playground whose keyboard model actually satisfies 2.1.2, whose no-JS state is
a working live preview, and which prints correctly" (audit). The Tab-indent
opt-in (checkbox before the fields, Escape exit, visible-text
`aria-describedby` help) is the single most reusable interaction design in the
audit — preserve it exactly.

Extraction requirements (audit gaps):

- **Error channel:** script errors currently arrive via `role=status`
  (polite); a reader mid-edit can miss that their demo broke. Add an assertive
  path (`role=alert` for the error tone only) or a documented option.
- **Inert served label:** `aria-label` sits on the langs `div` before any role
  exists — restructure so the label lands with the role at upgrade.
- **Strings object** for help text, statuses, "read only", pane labels.
- The frame-document token bridge (source hand-copies eight token values) must
  become a documented API; theme push reads `color-scheme`, not `data-theme`
  (DECISIONS #3).
- Five-module system reshaped into core behavior + Astro skin per the house
  pattern; sandbox + CSP defence-in-depth (no `allow-same-origin`,
  `default-src 'none'`) ports verbatim; `assertPlayground` guards port on the
  display-path model.

Planned expansions beyond source:

- Optional line numbers / column readout (audit: editor affordances are
  minimal "for a kit positioning this as a code playground").
- Console/output capture panel (opt-in, sandbox-safe).
- Export helpers: copy-as-single-file, Open-in-v0 hand-off (AI-native track).
- This component then powers the docs site's interactive prop playgrounds
  (cross-cutting track below) — dogfooding is the acceptance test.

---

## Wave 2 — Media

**Rationale:** the media patterns are the web's most broken accessible patterns
(research: carousels/lightboxes/media players are "precisely the patterns
practitioners cite as most broken in the wild") and the user steer is explicit:
grow **more options, styles, and variants than the source site needed**. Every
expansion below still rides the same invariants: served-HTML-complete, no
autoplay ever, enforced text alternatives, tokens-only styling.

### figure — standout 4, effort medium

Source: `Figure.astro`, `figures.css`, `image-guards.ts`.

The distinctive asset is the system (audit): a closed vocabulary of widths,
container-query breakouts that never overflow a scrollbar, and build guards
that make CLS and alt failures impossible (alt required or explicitly
decorative; caption+decorative refused; zoom+decorative refused; zero
dimensions are a build error).

Extraction requirements:

- **Decide the container contract** — the audit names this as the whole
  medium-effort cost: source width tiers hard-couple to `.article-page`'s
  container query and a `.prose >` child contract. The kit owns
  `--blocks-figure-*` knobs and documents the container-query root it needs.
- Document figcaption association (containment-only; some AT never fold the
  caption into the img description — audit note), with an `aria-describedby`
  opt-in.
- Guards port on the display-path model; keep the deterministic media-ID
  sequencer idea (stable HTML diffs).

Planned expansions beyond source:

- **Responsive images**: `srcset`/`sizes` support (source assumed a remote CDN
  and shipped none — audit notes the stated limitation).
- Light/dark image variants via `<picture>` + `prefers-color-scheme`, aligned
  with the kit's `light-dark()` theming.
- Crop/aspect presets (generalizing the site's `.crop-*` vocabulary) and
  frame styles (plain, hairline, raised) as component-local tokens.
- Long-description slot for complex images (a disclosure below the figure,
  associated to the image).
- Width tiers configurable beyond the fixed three (column/wide/bleed +
  consumer-defined).

### gallery — source standout 1, effort low (expansions raise its value)

Source: `Gallery.astro` + figures.css grid vocabulary.

Extraction requirements (the audit's two keepers):

- Conditional wrapper semantics — `<figure>` only with a caption,
  `role=group` only with a label, plain `<div>` otherwise — so an unnamed
  group never announces as "group".
- Parse-and-re-emit injection guard on every style-bound prop
  (`parseRatio`/`parseAspect`).

Planned expansions beyond source:

- **Gallery-to-lightbox flow**: click any member figure to open the lightbox
  *within the gallery set* with prev/next — spec'd under lightbox below.
- Layout presets: equal columns, weighted ratios, child spans (all in source)
  plus new quilt/mosaic presets that keep span clamping (source's guarantee:
  moving a figure between grids cannot break rows) and always preserve DOM
  reading order — no visual order that lies to AT.
- Group caption + per-item caption display options.

### lightbox — standout 4, effort medium

Source: `Lightbox.astro` + the `.lightbox`/`.fig__zoom` sections of
editorial.css.

A dialog-native, keyboard-complete zoom/pan lightbox with real-pixel sizing —
image resized, not transformed, so panning is native scroll — "genuinely rare;
Radix/shadcn ship nothing comparable and most lightbox libraries fail focus
management" (audit).

Extraction requirements (audit gaps):

- **Swap `disabled` → `aria-disabled` on the zoom buttons.** Zooming to
  MAX_SCALE currently disables the focused button and drops focus — the
  precise failure the sibling carousel documents and avoids. The audit says
  fix before shipping; do.
- **Wheel preference option**: a plain wheel over the image zooms instead of
  scrolling; defensible in a modal, but ship a `wheel: "zoom" | "scroll"`
  option (audit: "no setting to prefer scroll").
- **Strings object** (the keys sentence, "Enlarged image", button names).
- Carve the CSS out of editorial.css into a component sheet; replace
  `astro:*` lifecycle with the custom-element pattern; swap the Vite `?raw`
  icon imports for inline SVG.
- Keep verbatim: renders nothing until enhanced (no dead controls no-JS),
  native `<dialog>.showModal()`, focus return to opener, `<output>` zoom
  readout with hidden subject text, "no alt → no zoom button" refusal, native
  touch pinch untouched, `overscroll-behavior: contain` instead of a body
  scroll lock.

Planned expansions beyond source (user steer — zoom/pan modes and gallery
flows):

- **Zoom/pan modes**: real-pixel native-scroll (source default), fit-width,
  fit-height, percentage step presets, double-click-zoom-to-point. All modes
  funnel through the same keyboard-reachable `setScale` core (the source's
  by-construction keyboard completeness must survive every new mode).
- **Gallery/carousel flows**: prev/next within a set — the audit flags this as
  "the first feature request a kit will get" (an explicit non-goal in source).
  Adds a debounced polite live region ("Image N of M") reusing the carousel's
  announcement pattern, and focus that never drops when the image swaps.
- Caption display inside the dialog from the source figcaption.
- Backdrop styles honoring `prefers-reduced-transparency`; `data-blocks-part`
  hooks on all chrome for theming.

### carousel — standout 4, effort high

Source: `Carousel.astro`, `carousel.css`; filmstrip mechanics additionally
from `GearShelf.astro` + `gear.css` (audit: the strip is "the gear shelf's
strip by design").

Almost no kit ships a carousel with tablist semantics, manual activation,
`aria-disabled` step buttons, a debounced live region, a no-JS figure-list
fallback, and forced-colors support (audit).

**Policy, non-negotiable across all variants: no autoplay, ever.** No timer,
no wheel hijack (source reasons this against WCAG 2.2.2; it is a kit policy on
DECISIONS-level footing — a variant that auto-advances does not merge).

Extraction requirements (audit gaps):

- **Custom element re-init** — source has the module-scope-init ClientRouter
  hole; standardize per conventions §5.
- **Strings object** for every announcement ("Image 4 of 9", "Choose an
  image", "Previous image").
- Optional stage-level prev/next keyboard support (audit: the large image is
  currently inert; defensible, but offer it).
- Decouple figures.css and Icon.astro; keep the documented 1.4.10 reflow fix,
  focus-reveal compensation, gradient (not mask) edge fades, visible
  scrollbar, `overscroll-behavior-inline: contain`, and focus-carry when the
  active panel hides.

Planned expansions beyond source (user steer — layout variants):

- **thumbnails** — the source layout: scrolling thumb strip as a manual-
  activation tablist.
- **dots** — the classic layout, done right for once: dots are a manual-
  activation tablist with hidden-text names ("Image 3 of 9"), 24px+ targets
  with computed spacing arithmetic, two-channel selected state. Dots are the
  most-shipped and most-broken variant on the web; shipping an evidence-backed
  one is the point.
- **filmstrip** — the gear-shelf-derived variant: a focusable native scroll
  viewport (`tabindex=0` group) with script Home/End, the Chromium
  focus-reveal fix, painted-over edge fades, and fractional per-view peeking
  as the "there is more" signal. Close the shelf audit's gaps when folding it
  in: **conditional tabindex** (no tab stop when content fits — the script
  already computes `scrollable`) and an **operating hint for SR users**
  (role/instructions — audit: the group announces its label but not that
  arrow keys scroll it).
- **hero + thumbs** — combined stage/strip preset.
- Per-view count and gap as component-local tokens
  (`--blocks-carousel-per-view`, fractional values supported).
- Lightbox integration (zoom from the stage).
- **Tracked, not committed:** CSS carousel primitives
  (`::scroll-marker`, `::scroll-button`) as a progressive layer behind
  `@supports` — adopt only if the tablist semantics and manual activation
  survive intact; a CSS-only carousel that loses its accessible name graph is
  a regression, not a modernization.

### video — standout 4, effort medium

Source: `Video.astro`, `MediaRuntime.astro` (MediaDemo), `media-guards.ts`.

"No mainstream kit ships 'captions or a typed silent claim, else the build
fails'" (audit). The component stays deliberately boring — native `<video>`
with native controls — and the enforcement system is the product.

Extraction requirements (audit gaps):

- **Accessible-name guard**: a video with `caption` but no `label` currently
  has no accessible name (anonymous video). Make the name mandatory at build —
  require `label` or derive-and-confirm.
- Demo-mode toggle: offer a visible-label option (currently a lone icon
  control over moving picture with hidden text only).
- **Probe the "silent" claim**: `silent` is self-asserted; the audit suggests
  probing the audio track at build time. Do it (ffprobe-style check in the
  guard, with an escape hatch documented).
- Keep verbatim: exactly two legal states (real `<track kind="captions">` or
  `silent` + required text equivalent), **no `autoplay` attribute ever
  ships**, live `matchMedia` reduced-motion standdown mid-loop, explicit user
  pause outranking the IntersectionObserver, the AbortError-vs-refusal
  distinction, same-origin caption tracks, 44px pause control, in-element
  fallback link.

Planned expansions beyond source (user steer — enforced captions and
audio-description slots):

- **Audio-description slot**: `<track kind="descriptions">` support plus an
  optional described-version source swap (a second `src` the user can switch
  to); guard nudges toward AD or an explicit declaration that none is needed.
- **Transcript slot**: a paired disclosure/section associated with the video —
  shared pattern with the narration player.
- Figure/caption integration and poster enforcement (self-hosted, like the
  facade posters).
- **Tracked, not committed (deferred from Wave 2): chapters** — WebVTT
  chapters rendered as a navigation menu. Browsers ship no native
  `kind="chapters"` UI, so the menu means the runtime fetching and parsing
  a VTT file and driving seeks — the first scripted player surface in a
  component whose whole stance is that the player is the platform's. It
  needs its own design pass (menu semantics, current-chapter state, seek
  announcements) rather than an appendix to this extraction.

### embed-facade — Figma standout 5 / YouTube 4, effort high (as one primitive)

Source: `YouTube.astro`, `FigmaEmbed.astro`, `MediaRuntime.astro`,
`FigmaRuntime.astro`, `media-guards.ts`, `figma-guards.ts`, `media.css`,
`figma.css`.

**The generalization this wave exists for:** the source's two facades become
**one consent-facade primitive** (`<blocks-embed>` + a shared behavior core)
with **per-provider adapters: YouTube, Vimeo, Loom, CodePen, Maps, and a
generic iframe adapter** (Figma remains the prototype-class reference
adapter). The audit already points here: the Figma keyboard-trap pattern "is
worth generalizing to any application-in-an-iframe embed".

Shared core (union of both audits' strengths, minus their gaps):

- **Served state = poster + a real control to the real destination.** Form GET
  where the destination tolerates it (YouTube's `watch` form) or a real link
  where query params must survive (Figma's share URL) — the adapter chooses;
  the documented link-vs-form asymmetry becomes adapter API.
- Click-to-load builds the iframe; **accessible names are rewritten only after
  the intercept provably attaches** ("a control whose name outlives its
  behaviour is worse than no enhancement" — the audits' one-sentence design
  principle, already conventions §1.2).
- **Keyboard-trap mitigation as the default for every provider** (from the
  Figma facade): focus moves to a close control *outside* the frame, entering
  the trap is always a deliberate Tab, an escape-hatch link ships in the
  served markup and survives every failure state, deactivation restores the
  facade and returns focus to the origin.
- **Close/restore for every adapter** — closes the YouTube audit gap
  ("activation is one-way… a blank frame and no visible control").
- **Modified-activation passthrough** (meta/ctrl/shift/middle) everywhere —
  closes the YouTube gap; the Figma runtime already does it.
- **Announce the swap**: SR framing when the poster becomes a frame — closes
  the Figma gap (focus-to-close alone is a proxy, not an announcement).
- **Escape closes the frame** while focus is outside it — closes the Figma
  gap (cheap win; inside the cross-origin frame remains unreachable and the
  disclosure text says so).
- Build guards, generalized: iframe title required and worded to name the
  content, self-hosted poster required (generalized `assertPoster`), embed
  URL derived at build from a *parsed* URL — runtime never constructs
  third-party URLs from author strings; provider attribution/embed-host is
  config (the source hardcodes `EMBED_HOST 'sethcottle'`).
- Per-adapter strings: consent copy and the plain-language disclosure
  ("Hosted by X. Its keyboard behaviour is X's.") — all overridable.

Planned expansions beyond source:

- Provider privacy notes generated into each adapter's doc page (what loads,
  when, from where) — the facade is a privacy feature; say so with specifics.
- Optional per-provider consent persistence (default **off**; when enabled,
  stored client-side only).
- `prefers-reduced-data`/Save-Data respect: never upgrade the poster
  automatically under data saving.
- A documented "app-in-an-iframe" recipe generalizing the keyboard-trap
  pattern for embeds the kit doesn't ship adapters for (Storybook,
  CodeSandbox — from the Figma audit's note).

---

## Wave 3 — Structure & navigation

**Rationale:** the connective tissue of long-form pages. Mostly low-effort
commodity patterns executed unusually well in the source — cheap wins that
round out "everything an article needs". Ships as one release with the prose
hardening bundle.

### table-of-contents — standout 3, effort medium

Source: `TableOfContents.astro` + its CSS (seth-future `src/components/ui/`).

Scrollspy TOCs are common; this implementation beats the shipping ones on the
things they get wrong (audit): the monotonic-run recompute algorithm, the
100000px rootMargin single-frame-jump fix, the end sentinel for unreachable
last sections, click-moves-focus-to-heading, live `matchMedia` per click.

Extraction requirements (audit gaps):

- Configurable label element — the label is a `<p>`, so heading-nav users
  never discover the TOC; offer a heading option.
- Document that there is **no `aria-current` before upgrade** (served state is
  a plain list of working anchors — correct, but say it).
- `history.pushState` does not fire `hashchange` — document, and offer a
  `location.hash` mode for consumers that listen for it.
- Take headings as plain `{slug, text, depth}` data (drop the Astro
  `MarkdownHeading` type); promote `--blocks-table-of-contents-rail/-gap` and the pinned
  breakpoint to the public API (source hard-derives 76rem from its own shell
  arithmetic).
- Smooth panel reveal composed from motion tokens (audit nit: abrupt).

Expansions: depth-range options, sticky mobile "On this page" disclosure
variant, auto-extraction from the markdown pipeline (Wave 4 integration).

### breadcrumbs — standout 1, effort low

Source: `Breadcrumbs.astro` + article.css `.crumbs*`.
Requirements: `aria-label="Breadcrumb"` into strings; add a non-color hover
cue (audit: hover is currently `--ink-dim`→`--ink` alone; the rest-state
underline exemption is fine, the hover cue is not). APG shape ports as-is
(`<nav>` + `<ol>` + `aria-current="page"`, real aria-hidden separator
elements).

### page-nav — standout 2, effort low

Source: `PageNav.astro` + article.css `.page-nav*`.
Requirements: "Previous"/"Next" into the strings object (audit: the landmark
label is configurable but the direction words aren't — inconsistent i18n
surface). Keep: direction word as real text in the name, absent-when-empty (no
hollow landmark), single-link stays left-aligned so position cues stay
truthful.

### pull-quote — standout 3, effort low

Source: `PullQuote.astro` + editorial.css.
Requirements: audit found none material. Port the semantic rigor intact:
conditional `<figure>` wrapper only when attributed, spec-correct `<cite>` on
the work never the person, punctuation as real text (not `::before`), the
role-without-who / sourceUrl-without-source build errors. Specificity dance
against `.prose` is replaced by cascade layers.

### meta-list — standout 2, effort medium

Source: `MetaList.astro` + article.css.
Requirements: flatten the `iconTerm` dependency-injection to a plain slot
(audit: the pattern exists purely for Astro's CSS module-graph collection and
is "confusing API surface for a kit"); the icon-term tooltip path depends on
IconHint whose 1.4.13 behavior the audit could not verify from its file list —
either ship it with the fixed hint component (backlog) or default to visible
text terms. Keep: real `<dl>` discipline, drop-empty-values, icon-without-term
as a build error.

### link-list — standout 2, effort medium

Source: `LinkList.astro` + article.css.
Requirements: neutral `{label, url, primary}` prop shape (source props are
literally a content-collection type — the audit's strongest coupling);
**resolve the aria-hidden hostname asymmetry** (sighted users get destination
info SR users never hear — fold the host into the accessible name or make it
visible to all); `target=_blank` becomes an option, not forced (WCAG G200
advisory, same as prose-link).

### prose hardening bundle — standouts 1–3, effort low–medium

Source: `ProseTable.astro`, `ProsePre.astro`, `ProseLink.astro` (+
`links.ts`). One registry item (`prose`) installing all three; the Wave 4
rehype plugin applies the same fixes at the pipeline level for non-Astro
consumers.

- **prose-table**: make the tab stop conditional — a ResizeObserver toggling
  `tabindex` only when `scrollWidth > clientWidth` (the audit's "standard
  fix" for the unconditional-tab-stop noise) — and **name it**
  (`role=group` + label derived from the table's `<caption>`; the audit calls
  the unnamed stop an admitted live trade). Add the missing caption guard (an
  unlabelled data table currently passes the build — the one guard hole the
  audit found in the directory).
- **prose-pre**: own the naming end-to-end instead of deferring to a site
  Shiki transformer (audit: "the component is explicitly 'mostly a
  deferral'"); same conditional tab stop; language display names via strings.
  Keep the group-vs-region reasoning (code fences must not bury real
  landmarks) and the dedupe against pipeline-emitted attributes.
- **prose-link**: "(opens in a new tab)" via strings; new-tab forcing becomes
  an option (G200 — audit: "should be a consumer option in a kit");
  `site.url` becomes config. Keep `links.ts`'s URL-parsed external check with
  its host-spoofing test case — the audit names it the reusable core.
- **prose-image** ports as a *pattern*, not a component: the "component whose
  entire body is a refusal" (bare `![alt](src)` → build error printing the
  exact Figure invocation) becomes a remark lint rule in Wave 4, since the
  Astro components-prop mechanism "does not exist outside Astro" (audit).

---

## Wave 3.5 — Editorial conversion (requested 2026-08-11)

**Rationale:** requested directly by the author after seeing a call-to-action
card in the wild, and drawing on the gear page of the source site. These are
the blocks an article uses to move a reader somewhere: an action card, a
product recommendation, a subscribe or download offer. They run BEFORE Wave 4
at the author's direction.

**Charter check (DECISIONS #1):** these are editorial furniture that lives
inside an article, not app chrome, so they are in scope — but the boundary is
narrow and must be stated in the wave's DECISIONS entry: blocks ships the
presentation, the accessibility contract, and the **honesty** contract. It
never ships a backend, an analytics call, an identity flow, or a payment step.
Every one of these components is inert until a consumer points it at their own
destination.

### call-to-action — net new, effort low-medium

An in-article action card: a heading, an optional small badge, one sentence of
description, and exactly ONE action.

Requirements:

- **One real control per card. The whole-card-link antipattern is banned** —
  the audit already caught what it costs on the source's GearCard, where the
  accessible name concatenated name + reason + host + the new-tab note into a
  single unusable string. The card is not clickable; the button or link is.
- Badge text is real document text, never a colour-only signal, and never the
  only place a fact appears.
- An action that leaves the site says so, in text, before it is taken
  (the link-list rule: shown to everyone or shown to nobody).
- Heading level is a prop — a card must not dictate the page outline.
- Target size arithmetic shown, as everywhere else in the kit.

### product-card + shelf — part extraction, effort medium

A product recommendation inside an article, and the multi-item shelf the source
site's gear page renders. Sources: `GearCard.astro`, `GearShelf.astro`,
`gear.css` (audit entries in the media/motion audit: shelf standout 4, card
standout 2). The backlog's **shelf** entry is absorbed here.

Requirements:

- **The affiliate/sponsored disclosure is a BUILD GUARD.** A card marked
  affiliate or sponsored without a disclosure refuses to build. This is the
  kit's "invariants as build errors" personality pointed at ethics, and no
  component library ships it.
- The disclosure must PRECEDE the link in reading order and be programmatically
  associated with it. A disclosure a reader meets after the link has already
  failed at its only job (FTC's clear-and-conspicuous standard is about
  proximity and unavoidability, not mere presence).
- Fix the audited GearCard defects: no whole-card link; the truncated reason
  gets a real affordance or stops being truncated; the host is either in the
  accessible name or rendered for nobody (the link-list resolution).
- Shelf keeps the source's real strengths: a focusable native scroll viewport
  with Home/End, focus-reveal correction, edge fades — plus the audited fixes
  (conditional tab stop per the prose rule, a named region rather than a bare
  `role="group"` tab stop).
- Prices and availability are consumer data, never fetched by the kit.

### subscribe — net new, effort medium

Newsletter subscribe, and the gated variants: subscribe-to-unlock and
get-the-report/download.

Requirements:

- **Works with JavaScript off.** A real `<form action method>` that POSTs to
  the consumer's endpoint; enhancement only upgrades the submit to async and
  adds inline status. Backend-agnostic: an action URL or a submit callback.
- A real `<label>` (never placeholder-as-label), `type="email"`,
  `autocomplete="email"`, `inputmode="email"`.
- Errors are inline, associated by `aria-describedby`, flagged with
  `aria-invalid`, and announced; success and failure both reach a live region.
  Never colour alone, never a disabled submit as the error channel.
- **Gating must be honest**: gated content is genuinely ABSENT from the DOM
  until unlocked. Visually hidden gated text is bypassable, and it shows search
  engines something it hides from readers — that is cloaking, not a paywall.
  The component ships the honest shape and the doc states the dishonest one is
  not supported.
- No third-party script, tracking pixel, or embedded provider widget ships in
  any variant. If a consumer wants Mailchimp, they point the form action at it.
- Consent/marketing copy, all labels, and all statuses are strings props.

## Wave 4 — The markdown moat — SHIPPED (2026-08-11)

**Shipped:** all three packages, with the requirements below met.
`@blocks-md/rehype` (five plugins: `rehypeFootnotePreview`, `rehypeTabs`,
`rehypeFigure`, `rehypeLightbox`, `rehypeProse`; 143 tests),
`@blocks-md/remark` (five directives + nine lint rules; 101 tests), and
`@blocks-md/specimens` (colour-ramp, type-scale, spacing-scale, plus the
CSS custom-property parser, the dependency-free WCAG/oklch maths with the
dual-gamut worst case, and the drift guard; 200 tests). The decisions are
recorded in DECISIONS entry 18. The moat is demonstrated end to end on the
playground's `/markdown/` page — one plain `.md` file through a real unified
pipeline, rendered by the kit's own stylesheets and enhanced by the kit's own
behaviours — and `/tokens/` renders the specimens against the real tokens.css.
The spacing-scale bug-risk the audit named is closed: the 4px grid is derived
from the values and asserted in a test, not written in prose.

**What remains after this wave:** publishing (npm org + trusted publishing with
Sigstore provenance, per DECISIONS #5 — configured before the first release),
and the docs site on blocks.md, whose token pages this wave's specimens exist
to power. Neither is component work; both are release plumbing. Most of the
publishing half has since landed and none of it has been used — see Release
engineering below. The AT-testing program, React skins, theme packs and
`@blocks-md/mcp` continue as cross-cutting tracks below.

**Rationale:** the research's sharpest structural finding — "every surveyed kit
assumes you author JSX/Svelte templates by hand; none address the actual
authoring flow of editorial sites… 'consumable from a markdown pipeline' is a
core requirement no competitor has. This is a real technical moat, not just
positioning." The guards architecture the audits call the most portable idea in
the source ("a11y invariants as build errors") generalizes here into the
unified ecosystem.

### `@blocks-md/rehype` — the upgrade plugins (effort high, as a package)

HTML-level transforms that upgrade pipeline output into blocks served markup
(which is complete without JS by contract, so the plugins are safe on any
static site):

- `rehypeFootnotePreview` — GFM footnote output → footnote-preview markup.
  Near-free: the shipped behavior's selectors are already bound to remark-gfm
  output, which the audit calls "portable across remark-gfm ecosystems, which
  is most of the target market".
- `rehypeFigure` — markdown images → figure markup with intrinsic-dimension
  probing and the alt-required-or-decorative contract enforced in the
  pipeline.
- `rehypeLightbox` — opt-in zoom on figures (`data-zoom` stamping with the
  no-alt-no-zoom refusal).
- `rehypeTabs` — adjacent code-fence groups (and directive-marked headed
  sections) → `<blocks-tabs>` served markup.
- `rehypeProse` — the Wave 3 hardening (table wrapper, pre naming, link
  annotations) applied at the pipeline level for non-Astro stacks.

### `@blocks-md/remark` — directives and lint (effort medium)

- Directive syntax for plain markdown (no MDX required):
  `:::callout{variant=warning}`, `:::tabs`, `:::disclosure` — the
  Starlight-quality authoring surface, framework-portable (research: Starlight
  users constantly want these outside Starlight).
- remark-lint rules generalizing the source's guard system: bare-image
  refusal (ProseImage's idea), footnote orphans/duplicates/whitespace ids
  (footnote-guards), tabs structure and labels, callout channels, missing
  table captions — every rule a named-line error with a corrective message,
  per the house guard philosophy (conventions §8).

### `@blocks-md/specimens` — the docs-site-powering package

Source: `ColourRamp.astro`, `TypeScale.astro`, `SpacingScale.astro` +
`specimen-render.ts`, `colour.ts`, `token-source.ts`, `specimen.css`.

- **colour-ramp** — standout 5, effort high. "The crown jewel of the audit":
  swatches filled with `var(--token)` so even a parser bug is visibly wrong,
  ratios recomputed from the same file the browser reads on every build, and
  the dual-gamut worst-case measurement (spec chroma-reduction AND per-channel
  clamp, publish the lower) that conventions §2 already mandates.
  Requirements: make token-source's theme-scope resolution configurable
  (source hardcodes the site's exact cascade — the concentrated
  generalization cost per the audit), decouple specimen.css from `.prose`,
  and document the CSS-dependent both-themes-one-visible caveat. `colour.ts`
  is pure dependency-free TS and "ports as-is".
- **type-scale** — standout 4, effort medium *given the ramp infrastructure*
  (alone it would be high — audit). Keep: samples at `var(--fs-step)` so
  raised root sizes show the reader's own scale, both ends of `clamp()`
  printed, build-verified cross-theme consistency.
- **spacing-scale** — standout 3, effort medium. Fix the audit's one bug-risk:
  the "4px grid" sentence is asserted, not derived — derive it or drop it
  ("the one hand-written claim in a system whose whole premise is that claims
  are derived").

These power blocks.md's own token documentation (the specimen principle: docs
render from the same custom properties the site paints with, so they cannot
drift) and are a standalone product for any design-system docs site.

---

## Backlog — audited, valuable, unscheduled

Components that earned a place but not a wave yet. Each carries its audit
requirements forward; none may ship without them.

- **index-row** (DottedLeaderRow — 4, medium): the dotted-leader catalog row
  with one composed accessible name. Strip `data-project-*` passthroughs,
  bundle snap.css as the optional motion add-on, ship the accent-correction
  system (raw hex in, legible lightness out) as a theming feature.
- **filter-list** (WritingFilters generalization — 4, high): ship-hidden
  progressive enhancement, native-controls-only faceted filtering, URL-as-
  state. Must fix: debounce history pushes (audit: one entry per arrow-key
  step), heading level as prop, own row-data contract, a labeled results
  region.
- **shelf** (GearShelf standalone — 4, medium): likely absorbed into the
  carousel filmstrip variant; keep as its own item only if a non-media card
  shelf demand appears.
- **hint** (IconHint — 3, medium): must fix the hint-differs-from-label
  announcement gap, the missing coarse-pointer story, the roleless focusable
  span, and viewport collision before it ships. Blocks meta-list's icon-term
  mode.
- **reveal** (TimelineReveal — 2, low): rewrite on WAAPI +
  IntersectionObserver to drop GSAP (audit: removes the only real dependency).
  The failure-engineering checklist (never hidden by CSS, live reduced-motion
  teardown with inline-style cleanup, unreachable-trigger release) is the
  actual product.
- **snap highlight** (snap.css — 3, low): registered-`@property` color
  interpolation under `steps()` easing; document the focus-ring dependency
  (color-alone if consumed without one).
- **theme utility** (theme.ts — kit-worthy per audit): three-state
  (light/dark/system) with configurable storage key and `color-scheme`
  target, pre-paint inline snippet generated from the same constant (closes
  the documented drift risk), Astro after-swap re-apply as an adapter not
  core.
- **skip-link** (1, low), **pill** (1, low), **section-heading** (2, low):
  near-free; bundle into a `page-basics` registry item when convenient.
  Skip-link merges its global.css presentation in and gains a dev-mode
  missing-target warning (audit).
- **tile-stage / 3D tiles**: *recipe, not component* — see Non-goals.

---

## Cross-cutting tracks

### React skins

- **Strategy (fixed by DECISIONS #2, not revisitable here):** skins render the
  identical served HTML and import the same `@blocks-md/core` behaviors —
  a11y fixes land in core and reach every framework as versioned updates.
  React 19 supports custom elements properly (landscape research), so React
  skins are thin: a server-renderable component emitting the served markup +
  a client boundary that imports the behavior. No behavior forks, ever.
- **When:** alpha in 0.3 with the shipped four + outcome (smallest surfaces);
  parity target 0.5. Gate each React skin on the Astro version's AT matrix
  having at least one verified combo first — never ship a skin ahead of
  evidence.
- **Mechanics:** `registry/src/react/<name>/` mirrors the Astro layout, and
  each framework's usage example is its own addressable markdown (AI-native
  research: framework-tabbed examples collapse badly when scraped).

  **One registry per framework, not a second files set on one item** — the
  original wording here was unimplementable. A shadcn registry item has ONE
  `files` array and the CLI installs all of it, so a second set would make
  `npx shadcn add @blocks/tabs` drop the Astro *and* React skins into the same
  project. `registry.json` and `registry-react.json`, namespaced by the
  consumer as `@blocks` and `@blocks-react`, keep item names bare — `tabs` in
  both, never `tabs-react` — which is what preserves the one-item-per-doc
  mapping check-distribution asserts. The install target
  `src/components/blocks/<name>/` is unchanged and shared: `Tabs.astro` and
  `Tabs.tsx` do not collide, so an Astro project using React islands gets both
  side by side in one folder. See DECISIONS 30.

### Theming

- **Tailwind v4**: `@blocks-md/tailwind` ships an `@theme` mapping onto the
  same `--blocks-*` custom properties — Tailwind is a consumption format,
  never the source (DECISIONS #3). One mapping serves utilities and kit
  components from one runtime source.
- **Theme packs** (registry:theme items, three named directions to start):
  1. **Editorial** — the default, the seth-future voice: serif display, one
     accent hue at two lightnesses, dotted leaders, quiet dark-first planes.
  2. **Field Notes** — warm, light-first, print-adjacent: visible rules,
     tighter radii, extra care in the `@media print` styles.
  3. **Terminal** — mono-forward, high-contrast, sharp corners, `steps()`
     motion built on the snap easing.
  Every pack ships **measured** WCAG ratios for both themes on every pair
  (conventions §2 — computed, never estimated), a forced-colors verification
  pass, and re-measured accent-safe floor/ceiling values (the styling audit:
  the oklch lightness pins are palette-specific and must be re-verified under
  both gamut-mapping behaviors per palette).

### AT-testing program

Claims are table stakes; evidence is the differentiator (research: GOV.UK-style
per-component statements, and the practitioner community actively debunks
unverified claims). AGENTS.md already forbids claiming support before a human
tests the named combination.

**Layer 1 — shipped 2026-08-12 (DECISIONS 22, 23).** `packages/a11y` is a
private workspace package that drives headless Chrome over the built
playground, pushes the interactive components through the state transitions
their docs make claims about, and reads back Chrome's computed accessibility
tree through CDP. **48 claims across 26 of 26 components** as of 2026-08-14,
plus a whole-repo sweep for an accessible name that differs from its source
text by case alone — the count moves with the components. Coverage is
asserted against `docs/components/*.md`, so a component added without a check
fails the run — and conventions §10.7 makes a check part of the definition of
done, so the two hold each other up. It runs in CI on every push and pull
request, in the same job as the playground build so it audits those bytes and
not a second copy. `docs/at-testing.md` is the programme; DECISIONS 24 is the
first defect it found, which was a claim the repo had asserted the opposite of
in four places.

**Layer 2 — not started, and layer 1 does not move it.** Every support-matrix
cell in `docs/components/` still reads "not yet verified", because a correct
tree is necessary and not sufficient: nothing in layer 1 observes speech,
order, verbosity, interruption, browse-versus-focus mode or a rotor, and it
only ever asks Chrome. What the harness buys the first human tester is a
session spent on announcement flow instead of on rediscovering a broken name.

- **Matrix combos, in priority order:** 1) NVDA + Firefox (Windows),
  2) VoiceOver + Safari (macOS), 3) JAWS + Chrome (Windows),
  4) VoiceOver + Safari (iOS), 5) TalkBack + Chrome (Android).
- **Component order:** footnote-preview and tabs first (shipped, most
  interaction surface), then narration, playground, lightbox, carousel,
  embed-facade, annotated-image, before-after, then the static tail.
- **Published shape:** per-component matrix in the canonical doc — combo,
  date tested, result, known issues — replacing the "not yet verified"
  placeholders. Every entry dated; stale entries (>12 months) revert to
  unverified.
- Each pass also re-runs the non-AT checklist from AGENTS.md: keyboard-only,
  reduced-motion, print, forced-colors, 200% zoom, JS off.
- Findings feed the write-ups (how a footnote preview interacts with the
  virtual cursor, reduced-motion carousels, narration transcripts) — the
  research identifies these as both credibility and the content-marketing
  engine.

### AI-native v0.2

v0.1 already has the free tier: a spec-compliant registry (served by the
official shadcn MCP server with zero blocks code) and llms.txt. The v0.2 track
makes the a11y knowledge machine-addressable:

- **`@blocks-md/mcp`** — dedicated npx-runnable stdio server. Conventional
  tools (`search_components`, `get_component`, `get_component_metadata`,
  `get_examples` per framework) plus the differentiator no prior art has
  (research: Chakra/Nuxt UI/HeroUI all ship MCP servers, none expose
  accessibility): **`get_a11y_notes`** — WCAG mapping, keyboard table,
  screen-reader behavior, build-guard contract, and anti-patterns per
  component, served straight from the canonical doc's Accessibility and
  Anti-patterns sections. Write once, serve four ways (conventions §9) is
  what makes this nearly free.
- **Agent-skill bundle** — an installable skill (component-picking heuristics,
  the a11y checklist, registry commands) generated from the same markdown
  sources; reaches agents even with no MCP server configured.
- **Open in v0** buttons on every docs page. Caveat honored from research: the
  v0 open flow ignores `cssVars`/`css`, so component styles must live in
  component files — already true (css ships as `registry:file`).
- **AGENTS.md inside the npm packages** (consumer-facing usage rules, a11y
  non-negotiables, import paths) in the `files` array — agents working in a
  consumer's node_modules read it in place.
- **Agent-eval harness** — regression-test whether coding agents produce
  correct, accessible usage from the docs alone; run before each release. If
  an agent misuses a component, the doc (not the agent) gets fixed.

### Docs site — blocks.md

- Astro; every page dual-served as HTML and a raw `.md` sibling (llms.txt
  already links the `.md` convention; the research calls dual-serving "the
  single highest-leverage docs decision").
- `llms-full.txt` generated by concatenating the canonical docs.
- **Interactive prop playgrounds** on every component page — dogfooding the
  Wave 1 playground component (sandboxed, no-build, keyboard-correct). A
  component's doc page exercising its own states is also its ongoing
  regression fixture.
- Token pages powered by `@blocks-md/specimens` — self-verifying, cannot
  drift (the specimen principle).
- Per-component AT matrices rendered from structured data, with dates.

### Release engineering

**Nothing has been published.** All four publishable packages sit at 0.0.0,
the `@blocks-md` npm org is not registered, and `release.yml` is deliberately
manual-only (`workflow_dispatch`, no push trigger) so nothing can go out by
accident. What landed on 2026-08-14 is the set of things that have to be true
first, each of which was false until that day:

- **All four packages build.** core and specimens had none; core's exports map
  pointed at `src/`, so the published package would have handed every consumer
  raw TypeScript and asked their toolchain to compile a dependency — which
  Vite does and webpack's ts-loader and Next.js do not, and which leaves
  everything that reads types *without* compiling with nothing it can read.
  The three stylesheet subpaths still resolve to `src/styles/*.css` on
  purpose: `tsc` copies nothing, so moving them means a bespoke copy step for
  no gain (DECISIONS 28).
- **Declarations a consumer can resolve.** Every package emitted `.d.ts` files
  importing `./name.ts` — 66 specifiers, every one of which would have failed
  a consumer's typecheck, and none of which tsc, biome, `pnpm check` or the
  playground could see. `scripts/fix-dts-specifiers.mjs` runs in every build
  and check-distribution reads the emitted specifiers back (DECISIONS 29).
- **LICENSE files, and a guard that keeps them.** Four manifests declared
  `"license": "MIT"` for months with no LICENSE anywhere in the repo, and npm
  does not hoist a root LICENSE into a member tarball. check-distribution's
  publish-metadata section now refuses a public package missing description,
  license, repository, homepage, bugs, author or keywords, refuses a licence
  claim with no file, and refuses a file that `files[]` does not pack —
  which publishes the same nothing. `repository` is load-bearing: npm needs it
  to generate provenance, so a manifest without it fails the publish rather
  than going out unsigned (DECISIONS 30).
- **Changesets wired, and validated in CI.** `changeset status` catches a
  changeset naming a package that does not exist or is private, which the file
  format accepts and which would otherwise only detonate in `release.yml`
  after a merge. It is conditional on purpose — run unconditionally it also
  enforces "every PR touching a package declares a release", which is a real
  policy with real friction and the author's to choose. One `if` to delete.
- **CI enforces all of it.** `pnpm build` runs first in both workflows, which
  it did not before: `pnpm check` is `noEmit`, so nothing proved the artefact
  a consumer installs compiles, and both `pnpm check` and the playground build
  were latently broken on a clean checkout because `dist/` is gitignored.

Still open before a first publish, in order: register the `@blocks-md` org,
configure npm trusted publishing for the scope (Sigstore provenance from the
first release, DECISIONS 5 — it is harder to retrofit than to start with), and
swap `release.yml`'s `on:` block to push-on-main. The checklist lives in that
file.

### Release milestones

**Where this actually stands.** The component work these milestones stage is
done — 26 components and four packages, built and green — and none of it is
released. What is left in every line below is the half no amount of component
code produces: the docs site, the theme packs, React skins, the MCP server,
and the AT matrices. Whether that collapses into one first version or keeps
the staging below is a decision for the first publish, not for this file.

- **0.1 — "The wedge"** (built, not published): callout, disclosure, tabs,
  footnote-preview and narration shipped; registry + llms.txt live; npm
  trusted publishing with Sigstore provenance configured *before* the first
  release rather than retrofitted (DECISIONS #5) — see Release engineering
  above for what is still open.
- **0.2 — "Zero incumbents"**: Wave 1 complete (annotated-image,
  before-after, outcome, playground); docs site beta on blocks.md with
  dual-serving and llms-full.txt; first published AT matrices
  (footnote-preview, tabs, narration); `@blocks-md/mcp` alpha with
  `get_a11y_notes`; Open-in-v0 buttons.
- **0.3 — "Media, expanded"**: Wave 2 complete (figure, gallery, lightbox
  with zoom modes and gallery flows, carousel with thumbnails/dots/filmstrip,
  video with AD/transcript slots, embed-facade with at least YouTube + Vimeo +
  Figma + generic-iframe adapters); Editorial and Terminal theme packs;
  `@blocks-md/tailwind`; React skins alpha (shipped four + outcome);
  `rehypeFigure` + `rehypeFootnotePreview` alpha; AT matrices for lightbox
  and carousel.
- **Beyond 0.3** (sketch, revise as waves land): **0.4** = Wave 3
  (structure/navigation + prose hardening) + `@blocks-md/specimens` + Field
  Notes theme pack; **0.5** = markdown moat complete (`@blocks-md/remark`
  directives + lint), React parity, agent-eval harness in CI; **1.0
  criteria** = every shipped component has ≥3 human-verified AT combos with
  dates, Astro + React skin parity, three theme packs, MCP server stable,
  zero known unresolved a11y defects.

---

## Non-goals

- **App chrome.** No buttons, selects, menus, comboboxes, toasts, or dialog
  primitives — DECISIONS #1 is explicit: "If a component doesn't earn its
  place inside an article, it doesn't belong here — recommend Base
  UI/Bits/Starwind instead." The primitives war is over and blocks is the
  complementary layer, not a competitor.
- **Autoplay, in any component, behind any option.** The carousel/video
  no-autoplay policy is kit-wide and permanent (WCAG 2.2.2; the source's own
  reasoning, held under audit).
- **The universal reduced-motion catch-all in core.** The
  `* { animation-duration: 0.01ms !important }` page policy ships as a
  separate opt-in file only (conventions §4) — token composition already
  handles reduced motion for kit components.
- **The three.js tile engine.** ~2,000 lines of engine, cross-file
  camera-constant coupling, and a CDN-specific icon pipeline travel with it
  (media audit). The kit ships the *architecture* as a documented recipe —
  decorative canvas with a finished CSS twin, capability/save-data/
  reduced-motion gating, enforced text-equivalent sibling, focusin parity for
  hover effects — not the engine.
- **A second theming mechanism, un-namespaced tokens, or hex in component
  CSS.** DECISIONS #3; restated because theme packs will tempt it.
- **Framework-forked behaviors.** Skins wrap core; they never reimplement it
  (DECISIONS #2).
- **Unverified accessibility claims.** No support-matrix cell leaves "not yet
  verified" without a named human test with a date (AGENTS.md). Marketing
  copy never outruns the matrices.
