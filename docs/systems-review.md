# Systems review — blocks as a system

> **Palette note (2026-08-12).** This report predates the shadcn re-theme
> (DECISIONS 20). Every contrast ratio quoted below describes the OLD violet
> palette and is now wrong — the findings and reasoning stand, the numbers do
> not. Recompute with `packages/specimens/src/colour.ts` before carrying any
> figure from this document into code.

> ## Fixed in this pass — 2026-08-11 (added after the review)
>
> The findings below were worked in four parallel chains and then re-proved,
> finding by finding, against the working tree. Each fix was re-verified with
> the evidence the finding itself used — the same greps, the same built-HTML
> checks, the same executed guards, and Chrome measurements on a fixture
> composing a TOC, a tab set holding a fence and a zoomable figure, a narration
> player and two lightboxes on one page. **The decisions are recorded in
> `DECISIONS.md` entry 19**, and the composition contract the review named as
> the root cause of five findings is now `docs/conventions.md` §11.
>
> **Closed and re-proved: 2.1 (blocker), 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.10,
> 2.11, 2.12, 2.13, 2.14, 2.15, 2.16, 2.17.**
>
> **Partially closed:**
>
> - **2.8** — `assert*Markup` landed for **video, gallery, before-after and
>   disclosure** (each executed against its own doc's copy block: passes whole,
>   refuses trimmed, names the file). **carousel and narration still publish a
>   hand-written path with no guard.** The rule is now normative in
>   conventions §8; the two components are named as open in DECISIONS 19.6.
>
> **Still open, deliberately:**
>
> - **2.9** (caption typography) — reserved for the human visual pass, along
>   with everything in §4. Untouched here.
> - **§3.7's code half** — footnote-preview still does not close a panel that
>   was already open when a modal `<dialog>` appears. The other half of the
>   rule is satisfied by inertness. Rule written down first (conventions §11.3
>   rule 4, flagged as not-yet-implemented); analysis in DECISIONS 19.6.
> - **§3.1–§3.6 consistency debt** generally, except the items promoted into §2
>   fixes above (`--blocks-motion-scale`, the `newTab` contract, the
>   `blocks-toc` short name, product-shelf/lightbox predicate duplication) and
>   the kit's last un-namespaced window-registry key, which was renamed to
>   `blocks-footnote-preview/state`.
>
> **Found while re-proving, not by the review:** tabs' `FOCUSABLE` matched a
> bare `[tabindex]`, so a `tabindex="-1"` heading — which table-of-contents
> stamps on every heading it spies — counted as focusable and made the shown
> panel withdraw its own tab stop, leaving no way into it. Fixed by filtering
> matches through `node.tabIndex >= 0`. This only appears when a TOC and a tab
> set share a page, which is precisely the composition §11.5 prescribes and no
> playground page had; **it was a regression introduced by 2.2's own fix** and
> is the sharpest argument for building that page.
>
> Gates at the end of the pass: `pnpm check` green, `pnpm build` green,
> `pnpm --filter @blocks-md/playground build` green (28 pages),
> `pnpm check:distribution` green, 445 package tests passing (rehype 143,
> remark 102, specimens 200), 0 failures.
>
> Everything below is the review **as written on 2026-08-11** and is
> deliberately not edited: it is the record of what was found, not a status
> board. Line numbers in it refer to the pre-fix tree.

**Dated 2026-08-11. A snapshot, not a contract.** `DECISIONS.md` remains the
contract and `docs/conventions.md` remains normative. Where this document
disagrees with a recorded decision, the decision wins until somebody appends a
new entry. Nothing here was fixed; **no file in the kit was modified.**

Method: five system-level lenses (composition, tokens, API, duplication, docs)
swept the 27 components, the 16 behaviors, tokens.css, 26 docs, 26 registry
items, 4 packages and the built playground. Every claim below was re-verified
against the working tree by the synthesizer — file reads at exact lines,
mechanical diffs in Node, greps over all 28 stylesheets, the shipped
`apps/playground/dist/` HTML, and the workspace test suites (444 tests:
rehype 143, remark 101, specimens 200 — **0 failures**). Claims whose evidence
did not survive that check are in §6.

---

## 1. Verdict

**The kit is in good shape, and the parts hardest to hold together across five
waves are the parts that held.** The headline drift risk the journal itself
flagged did not materialise: scroll arithmetic really does have one home
(`overflowState` / `revealInline` in `scroll-region.ts`) and every consumer
calls it with no divergence. `registry.json` is byte-identical to all 26 item
files modulo `$schema`, alphabetical, and all 104 `files[].path` entries exist.
All 26 docs carry all seven §9 sections and all five frontmatter keys, and every
props table matches its Astro interface in both directions. Every support matrix
honestly reads "not yet verified". `sideEffects` names exactly the 13 behaviors
that self-register an element and omits exactly the 3 that do not. Id minting is
collision-free across all six runtime counters. Zero hex values, zero raw
durations, zero font stacks and zero component-level `prefers-reduced-motion`
queries in any of the 28 stylesheets. The specimens suite recomputes every ratio
in `tokens.css` and passes.

**The structural weakness is one level up from the code that was reviewed.**
Every component passed its own adversarial review, and every one is correct
alone. What no single-component review could see is that five behaviors write
into the document *outside their own subtree*, three claim a top-layer surface,
one binds a document-level key, and **nothing in the kit records who owns what**.
So a component reads a snapshot of a page another component is about to rewrite
(finding 2, live on the kit's own `/markdown/` page), a page-wide key steals
Space from every scroll container the kit itself mints (finding 4), and an
enhancement replaces a working platform navigation with three hand-rolled steps
that skip the platform's reveal algorithms (finding 1). There is no
"Composition" section in `conventions.md` and exactly two cross-component
warnings across 26 docs. That gap is the root cause of five of the seventeen
"fix before publish" items.

The second theme is **wave-boundary drift in the surfaces no one component
owns**: guard parity splits exactly on the wave-2 media set, the caption
typography role holds two contradictory house policies each written into a CSS
comment, `--blocks-motion-scale` carries two different inline fallbacks with an
accessibility argument on one side, and the naming of shared concepts (heading
level, heading text, host toggle, the new-tab announcement) forked wave by wave.
None of it is broken; all of it is the kind of thing a consumer notices on their
second component and cannot un-notice.

The third is **the distribution surface**, which is the one place the kit's own
rule — "accessibility invariants are build errors, not lint warnings" — is not
applied at all. There is no CI guard over registry/doc/llms.txt consistency, the
install command printed in all 26 docs has no documented way to resolve, and the
kit's only runtime dependency has no package doc.

**Counts after verification: 1 blocker, 16 major, 18 minor, 8 nit** (§3 groups
several related minors and nits under one heading, so the section headings do not
count one-to-one). Four findings were dropped or materially downgraded (§6); one
had already been fixed in the working tree.

---

## 2. Fix before publish

### 2.1 BLOCKER — A table-of-contents row pointing into a collapsed container is a dead link

**`packages/core/src/behaviors/table-of-contents.ts:724-741`**

In the default `history="push"` mode (and in `"none"`), the row handler replaces
the browser's fragment navigation with three hand-rolled steps:

```js
event.preventDefault();
const behavior = prefersReducedMotion() ? "auto" : "smooth";
heading.scrollIntoView({ behavior, block: "start" });
heading.focus({ preventScroll: true });
history.pushState(null, "", link.getAttribute("href") ?? `#${slug}`);
```

None of the three runs a platform reveal algorithm. `pushState` explicitly does
not perform a fragment navigation, so neither the ancestor `hidden="until-found"`
revealing algorithm nor the ancestor `<details>` revealing algorithm ever runs;
`scrollIntoView` on an element whose ancestor is `content-visibility: hidden` has
nowhere to go; and `focus()` on skipped contents is a no-op. Result: the panel
stays collapsed, the page does not move, focus stays on `<body>` — **and the
address bar now claims the reader is at a section that is not on screen.**

The kit guarantees this collision. `DECISIONS.md` entry 8 makes hidden tab panels
`hidden="until-found"` on purpose; disclosure is a native `<details>`; and a TOC
is generated from an article's own headings. `hash` mode is unaffected — the
handler returns at :717 *before* `preventDefault` — which is the kit's own proof
that the platform path is the correct one.

This inverts the rule the kit states verbatim at `scroll-region.ts:39-44`:
enhancement that can only remove an affordance must not leave a reader worse off
than the document did. Here the enhancement removes an affordance the served
document had.

**Fix.** Before `preventDefault()`, walk the heading's ancestors and reveal:
for each ancestor whose `hidden` is `until-found`, dispatch `beforematch` at it
and remove the attribute (tabs' own listener at `tabs.ts:395` is already wired to
answer that); for each ancestor `<details>` that is not `open`, set `open = true`.
Do it before measuring so `scrollIntoView` lands on a laid-out heading. Cheaper
and more robust alternative: if **any** ancestor of the target is collapsed, do
not intercept at all — return early exactly as `hash` mode does, let the platform
run reveal + scroll + focus, and write the history entry from a `hashchange`.
Add the case to `docs/components/table-of-contents.md`'s Anti-patterns beside the
existing `:target` note.

---

### 2.2 MAJOR — tabs freezes a focusability snapshot that two other behaviors rewrite milliseconds later (live on the kit's own /markdown/ page)

**`packages/core/src/behaviors/tabs.ts:297`** · **`scroll-region.ts:536-539`** ·
**`lightbox.ts:574-580`** · **`apps/playground/src/pages/markdown.astro`**

```js
const panelIsStop = panels.map((panel) => !panel.querySelector(FOCUSABLE));
```

The comment above it says "the answer cannot go stale here because a panel's
contents do not change." `FOCUSABLE` (tabs.ts:139-154) includes `[tabindex]`, and
its own comment names the exact case: a highlighted fence renders as
`<pre tabindex="0" role="group">`. That is precisely the kit's served
`<blocks-prose-pre>` markup. But:

- **`scroll-region.ts:536-539` REMOVES** that `tabindex` (and the `role`) the
  moment the fence does not overflow — verified: the demote branch ends
  `scroller.removeAttribute("tabindex"); attached.hint?.setAttribute("hidden","")`.
- **`lightbox.ts:574-580` ADDS** a `<button>` to any `.blocks-figure[data-zoom]`
  in the document.

Both fire after tabs has already frozen its answer. `select()` then reads the
stale array at tabs.ts:338, 344 and 375.

**This composition already ships.** In `apps/playground/dist/markdown/index.html`
the pipeline-built `<blocks-tabs>` holds three panels, each containing a
`<blocks-prose-pre>` whose served `<pre>` is:

```html
<pre class="blocks-prose-pre__code" data-blocks-part="prose-pre-code"
     data-blocks-scroller role="group" tabindex="0"
     aria-labelledby="blocks-prose-1-name" aria-describedby="blocks-prose-1-hint">
```

At attach every panel scores `panelIsStop = false`. At any width where a fence
fits, scroll-region strips its `tabindex`, and the shown panel ends with **no tab
stop of its own and no focusable descendant** — the state APG's rule exists to
prevent. The reverse direction (a `<Figure zoom>` in a panel, lightbox attaching
after tabs) gives the panel *both* its own stop and a real control: the "empty
stop between the tabs and the thing the reader was tabbing towards" that the
comment at tabs.ts:364-374 says it avoids.

**Fix.** Stop caching. Recompute the predicate inside `select()` for the incoming
panel (and the outgoing one when clearing) — one extra `querySelector` per tab
change on a subtree the browser is already laying out. Because the stop already
roves (DECISIONS 15), the write points are the same three lines; only the
predicate moves. Belt-and-braces: have scroll-region's demotion and lightbox's
`enhanceFigure` dispatch a bubbling `blocks:focusability-changed` an ancestor
`<blocks-tabs>` re-evaluates on, so the answer also survives a resize that
demotes a fence while its panel is showing.

---

### 2.3 MAJOR — lightbox claims every figure document-wide; a second instance is dead, and removing the first kills zoom page-wide

**`packages/core/src/behaviors/lightbox.ts:574-580`** ·
**`registry/src/astro/lightbox/Lightbox.astro:23-25`**

```js
private enhanceAll(): void {
  const figures = document.querySelectorAll<HTMLElement>(OPTED_IN);
```

Document-scoped, not `this`-scoped. The first element to connect claims every
`.blocks-figure[data-zoom]` on the page and stamps `FIGURE_READY`; a second
instance finds nothing unmarked, records `records = []`, and still sets
`data-blocks-ready`. `teardown()` (:1621-1626) then unwraps every figure in
`this.records` — i.e. the whole page — and nothing re-enhances, because
`refresh()` (:494) is only ever called manually.

`Lightbox.astro:23-25` asserts the opposite: *"A second copy on one page is
harmless (the ready mark makes enhancement idempotent) but pointless."* It is not
harmless. The second instance's `wheel`, `fit`, `step`, `maxScale` and `strings`
are silently dead for every figure on the page — the shape an editorial site gets
the moment an article body is assembled from MDX partials — and removing the
first instance strips the trigger off **both** figures while the surviving
instance still reports `data-blocks-ready`.

**Fix.** Two independent changes. (1) Make ownership explicit rather than
first-come: `enhanceAll()` claims only figures for which `this` is the closest
following `blocks-lightbox` in document order (`compareDocumentPosition`), which
preserves the render-once-at-the-end convention for the single-instance case.
(2) Whatever the scoping rule, make `teardown()` hand back rather than drop:
after unwrapping, `for (const el of document.querySelectorAll("blocks-lightbox[data-blocks-ready]")) el.refresh()`.
Then correct the `Lightbox.astro:24` comment and add "do not render more than one
per page" to `docs/components/lightbox.md`'s Anti-patterns — the doc says
"Render once per page" in Usage but never says what happens if you don't.

---

### 2.4 MAJOR — narration's Space veto omits `role="group"`/`role="region"`, so it steals Space from every scroll container the kit mints

**`packages/core/src/behaviors/narration.ts:433-451, 454-464`** ·
**`docs/components/narration.md:331`**

`SPACE_IS_TAKEN` lists `button, checkbox, combobox, gridcell, link, listbox,
menuitem, menuitemcheckbox, menuitemradio, option, radio, searchbox, slider,
spinbutton, switch, tab, textbox, treeitem` — and neither `group` nor `region`.
`SPACE_IS_TAKEN_TAGS` has no `PRE` and no `DIALOG`.

Every focusable scroll container in this kit is `role="group" tabindex="0"`, by
design and by build guard:

| Where | Line |
|---|---|
| `registry/src/astro/prose/ProsePre.astro` | :28, :188 (`tabindex: "0"`) |
| `registry/src/astro/prose/ProseTable.astro` | :126 |
| `registry/src/astro/product-shelf/ProductShelf.astro` | :252 (guards.ts:349 makes omitting it a build error) |
| `registry/src/astro/carousel/Carousel.astro` | :186; `carousel.ts:938` |
| `registry/src/astro/playground/Playground.astro` | :335 |
| `packages/core/src/behaviors/lightbox.ts` | :775-776 (the dialog stage) |

On a focused scroll container Space is the platform's page key. Nothing calls
`preventDefault` on it, so narration's `event.defaultPrevented` guard
(narration.ts:488) never trips and narration wins.

`docs/components/narration.md:331` states the opposite: Space is *"never inside
form fields, buttons, links, editable or shadow-rooted content, **or any ARIA
role where space already acts** (composedPath veto)."* On a `role="group"`
scroller space does already act, and it is not vetoed. (The rest of that sentence
holds — contentEditable, shadow-rooted fields, the playground's `<textarea>` and
native `<video>`/`<audio>` are all correctly vetoed.)

**Fix.** Do not extend the role list — the FAB's own `role="group"` wrapper
(narration.ts:1134) would start vetoing itself. Add one test to the composedPath
walk: veto when the node is focusable (`node.tabIndex >= 0`) **and** genuinely
scrollable (`scrollWidth > clientWidth || scrollHeight > clientHeight`). That is
exactly "this element answers scroll keys", it needs no role list, and it covers
hand-written consumer scrollers a role list would miss. Then correct
`narration.md:331` to name the rule that is actually implemented.

---

### 2.5 MAJOR — narration's document Space handler fires for the inert page behind an open modal `<dialog>`

**`packages/core/src/behaviors/narration.ts:484-493`** ·
**`packages/core/src/behaviors/lightbox.ts:928`**

`lightbox.ts:928` opens the enlarged image with `showModal()`, making the whole
document outside the dialog inert. `onDocumentKeydown` is bound on `document` and
has no notion of the top layer — keydowns raised inside the dialog bubble to
`document` and are handled normally:

```js
function onDocumentKeydown(event: KeyboardEvent): void {
  const state = coordination();
  if (event.code !== "Space" || state.active === null) return;
  ...
  event.preventDefault();
  state.active.toggle();
}
```

The lightbox stage is a real scroll container (`stage.tabIndex = 0;
stage.setAttribute("role","group")`, lightbox.ts:775-776) whose entire pan model
is the platform's — "panning is native scrolling: arrow keys, Page keys, Home,
End" (lightbox.ts:31-33) — and Space is part of that set. Worse than losing the
key: the player the reader just started is behind an inert backdrop, so no
control on screen can stop it. The only ways out are Escape (closing the image
they were reading) or Space again.

**Fix.** Gate the document handler on the top layer, not only on the composed
path: walk the composedPath and veto when it crosses an element matching
`dialog:modal` (or `:popover-open`) that does not contain the active player. That
single rule also settles the general question the kit has never answered — **a
page-wide shortcut must not act for a region the platform has declared inert.**

---

### 2.6 MAJOR — carousel's filmstrip re-implements the scroll-region state machine and diverges six ways; DECISIONS.md records a relationship that does not exist

**`packages/core/src/behaviors/carousel.ts:978-1001, 1074-1081`** ·
**`scroll-region.ts`** · **`DECISIONS.md:772-773`**

`DECISIONS.md:772-773` states: *"`behaviors/scroll-region.ts` — the shared base
class carousel, prose and product-shelf now extend"*. The class declarations say
otherwise:

```
prose.ts:48          export class BlocksProseScroll extends BlocksScrollRegion {}
product-shelf.ts:93  export class BlocksProductShelf extends BlocksScrollRegion {
carousel.ts:362      export class BlocksCarousel extends BaseElement {
```

Carousel imports only the two arithmetic functions and hand-rolls the machine
around them in `enhanceFilmstrip()`. **The arithmetic did not drift** (both call
`overflowState`); the state machine did, six ways:

1. **Observation set.** `scroll-region.ts` observes four things — the scroller
   (:314-315), its content child (:316-317), a `MutationObserver` on
   childList/subtree/characterData (:349-350), and `document.fonts.ready`
   (:382-386). `carousel.ts:1080-1081` observes one: `resizeObserver.observe(stage)`.
   A filmstrip whose slides a client-side filter shortens gets no re-measure at
   all (slides are `flex: 0 0 calc(...)` of the scrollport, carousel.css:646-650,
   so no observed box changes).
2. **No `promoted` write guard.** `scroll-region.ts:475-487` explains why one is
   required — "a mutation per scroll frame means a MutationObserver storm … and
   an accessibility-tree recalculation for a region whose semantics did not
   change" — then guards with `if (attached.promoted === true) return;`. The
   filmstrip has none: `stage.tabIndex = 0; stage.setAttribute("aria-describedby", hintId)`
   run unguarded inside `update`, which is bound to `stage.addEventListener("scroll", update, {passive:true})`
   at carousel.ts:1074. Two attribute mutations per scroll frame, per filmstrip.
3. **The hint span is never hidden.** `scroll-region.ts:508/539` toggles the hint
   behind `[hidden]` in lockstep; the filmstrip only drops the reference. The span
   is served unconditionally (`Carousel.astro:200`), and `grep '__hint' carousel.css`
   returns nothing, so nothing hides it. Its text is
   *"Horizontally scrollable. While the strip is focused, the arrow keys scroll
   it; Home and End jump to its ends."* — read in browse order in two states where
   it is **false**: the served no-JS state (carousel.css:628-632 gates
   `display:flex; overflow:auto hidden` behind `[data-blocks-ready]`, so with no
   script the stage is a vertical grid that scrolls nowhere and is not focusable),
   and the enhanced-but-fitting state.
4. **`role`/name not in lockstep.** Set once at carousel.ts:938-946, lifted only
   in teardown. Beyond the lockstep: the root already carries
   `role="group" aria-labelledby={labelId}` (`Carousel.astro:186-187`) and the
   stage is given that *same* labelledby, so every enhanced filmstrip permanently
   nests a second group with an identical accessible name inside the first.
5. **`aria-describedby` demoted wholesale.** `scroll-region.ts:529-535` subtracts
   only the hint's id and keeps a description a pipeline may have written;
   `carousel.ts:1000` does `stage.removeAttribute("aria-describedby")`.
6. **Teardown does not restore the document's hint visibility.**
   `scroll-region.ts:415` restores `servedHintHidden`; `carousel.ts:1131` only
   removes a hint the behaviour itself created.

**Not a defect, do not "fix":** the filmstrip's tab stop is *additive* where
scroll-region's is subtractive. That is correct here — the scroller itself only
exists under `[data-blocks-ready]`, so there is no served overflow to be
unreachable, and DECISIONS 16's subtractive rule does not apply.

**Fix.** Extract the promote/demote machine from the class into an exported
`attachScrollRegion(root, scroller, hint, { additive: true })` in
`scroll-region.ts` and have the filmstrip call it (carousel cannot change its
base class — it also serves tablist variants). It must pick up the content-child
ResizeObserver, the MutationObserver, `document.fonts.ready`, the `promoted`
guard, the hint `[hidden]` toggle and the role/name lockstep, and must stop
minting a second group with the root's own name. Separately, serve the filmstrip
hint `hidden` and un-hide it on enhance, so the served document's claim is true.
**And correct `DECISIONS.md:772-773`** — that sentence is exactly why a later
pass would not look here.

---

### 2.7 MAJOR — lightbox writes the kit's overflow predicate a third time, without the documented one-pixel slack

**`packages/core/src/behaviors/lightbox.ts:1527-1531`** ·
**`scroll-region.ts:154-168`**

```js
// scroll-region.ts:159-168 — with the reason written above it
export function overflowState(viewport: HTMLElement): ScrollRegionState {
  const room = viewport.scrollWidth - viewport.clientWidth;
  const fromStart = Math.abs(viewport.scrollLeft);
  return { room, scrollable: room > 1, atStart: fromStart <= 1, atEnd: fromStart >= room - 1 };
}
```
> "One pixel of slack at each end: fractional scroll positions are normal at
> fractional device pixel ratios, and an exact comparison leaves a fade showing
> over a strip that has nothing left to reveal."

```js
// lightbox.ts:1527-1531 — no slack, and lightbox.ts imports nothing from scroll-region
const scrollable =
  parts.stage.scrollWidth > parts.stage.clientWidth ||
  parts.stage.scrollHeight > parts.stage.clientHeight;
if (!scrollable) return;
```

Consequence chain on a subpixel false positive (browser zoom at 110%, DPR 1.25 —
precisely the case scroll-region names): `onPointerDown` enters drag mode with
zero real room, adds `is-dragging` (which sets `pointer-events:none` on the image
and `cursor: grabbing`, lightbox.css:478-487), a 4px jiggle during the press sets
`this.dragged = true` (lightbox.ts:1487), and that flag swallows the click at
lightbox.ts:1386-1389 **before** the close test at :1391. Net: at fit scale with
subpixel overflow, click-to-dismiss on the backdrop silently does nothing on the
first attempt, and the cursor reads `grabbing` on a picture with nowhere to go.

**Fix.** Call the shared function. The lightbox genuinely needs both axes, so add
a block-axis sibling to `scroll-region.ts` (`overflowStateBlock`, or extend
`ScrollRegionState` with `roomBlock`/`scrollableBlock`) rather than inlining a
second raw comparison. The shared home already owns the epsilon and the reason
for it.

---

### 2.8 MAJOR — six components publish a "copy it whole" hand-written markup block and ship no guard for that path; video names the invariants it cannot enforce

**`registry/src/astro/{video,disclosure,carousel,gallery,narration,before-after}/guards.ts`**

`grep -cE 'export function assert\w*(Markup|Source)'` over every
`registry/src/astro/*/guards.ts`: 14 components export one. These six publish a
copy block and export none:

| Doc | The copy block | Guard |
|---|---|---|
| `docs/components/video.md:93` | "Hand-written HTML for component-free markdown pages (copy whole…" | none |
| `docs/components/before-after.md:70` | "Hand-written HTML for component-free markdown pages (copy whole…" | none |
| `docs/components/carousel.md:84` | "Hand-written HTML for component-free markdown pages…" | none |
| `docs/components/gallery.md:91` | "Hand-written HTML for component-free markdown…" | none |
| `docs/components/narration.md:185` | "Served (skin-rendered or hand-written; a complete working player)" | none |
| `docs/components/disclosure.md:182` | "Sites rendering hand-written markdown should also refuse…" | none |

`docs/components/video.md:118` says it outright:

> The hand-written form has no build guards — the rules the component enforces
> (captions-or-silent, a labelled video, no `autoplay`, intrinsic dimensions, a
> poster, root-relative tracks) are YOUR contract to keep on that path.

The split falls exactly on a wave boundary: every wave-3/3.5 component got a
markup guard and carries the paired sentence the wave-2 media docs lack ("This is
the canonical copy block — copy it whole; the guard below refuses…", e.g.
call-to-action.md:111, callout.md:53, subscribe.md:137). AGENTS.md non-negotiable
#6 and conventions §8 make no exception for the hand-written path, and DECISIONS
18 already established "guard parity: a pipeline refusal is as strict as the
skin's guard" for the markdown packages — this is the same principle, unapplied
to the markdown *copy-paste* path.

**Fix.** Add `assert*Markup` to the six; **video first** — its own doc lists a
ready-made rule set and `assertSubscribeMarkup` is the closest template. Where a
guard is genuinely impossible, delete the copy block rather than shipping an
unguarded one, and record the choice in DECISIONS. Right now the kit's headline
promise is true on one authoring path and false on the other it publishes.

---

### 2.9 MAJOR — two contradictory, both-documented house policies for media-caption typography

**visual-pass relevant.** See §4.

`registry/src/astro/{figure,gallery,video,carousel,lightbox,annotated-image}/*.css`
· `registry/src/astro/{embed,before-after}/*.css`

Seven components pin the caption role; two deliberately do not, and each side
argues for itself in a comment.

```css
/* figure.css:141-146 — and identically gallery.css:125-130, video.css:202-207,
   carousel.css:174-179, lightbox.css:245-251 */
.blocks-figure__caption {
  color: var(--blocks-ink-dim, CanvasText);
  font-size: var(--blocks-fs-small, 0.8125rem);
  line-height: var(--blocks-lh-normal, 1.5);
}
```

```css
/* embed.css:327-329 — verbatim in before-after.css:500-501 */
/* Body colour is left to the consumer's prose styles (a kit cannot name them) */
.blocks-embed__caption {
  margin-block-start: var(--blocks-space-3, 0.75rem);
  max-inline-size: var(--blocks-measure-caption, 46rem);
}
```

Measured in the built playground: `.blocks-figure__caption` 13px /
`rgb(161,161,166)`; `.blocks-embed__caption` 17px / `rgb(237,237,239)`;
`.blocks-before-after__caption` 17px / `rgb(237,237,239)`. Neither `embed.md` nor
`before-after.md` documents the divergence.

**Fix.** Pick one policy and state it in `conventions.md` as the caption
contract. The majority rule (7 components: ink-dim + fs-small + a measured ratio
comment) is almost certainly the intent — adopting the minority rule would delete
seven measured contrast pairs. If so, add the pair plus
`line-height: var(--blocks-lh-normal, 1.5)` to `.blocks-embed__caption` and
`.blocks-before-after__caption` — and **compute the ratio, do not carry a number
from this document into the comment.** This report predates the shadcn re-theme
(DECISIONS 20), so every ratio it quotes describes the old violet palette:
`--blocks-ink-dim` on ground was 7.13:1 / 7.69:1 then and is **8.45:1 / 10.65:1**
now. Measure with `packages/specimens/src/colour.ts`, as conventions §2 requires.

---

### 2.10 MAJOR — conventions §2's inline-fallback rule is applied unevenly; callout and the footnote panel lose all padding under partial adoption

**visual-pass relevant.** See §4.

**`registry/src/astro/callout/callout.css:35, 39, 47`** ·
**`registry/src/astro/footnote-preview/footnote-preview.css:357, 360`** ·
**`registry/src/astro/disclosure/disclosure.css:26-34`**

`disclosure.css:26-34` spells the policy out and honours it — "the border
shorthands (a failed var() invalidates the whole shorthand, border-style resets
to `none`…) and the summary padding". Callout does not:

```css
.blocks-callout {
  padding: var(--blocks-space-4) var(--blocks-space-5);     /* :35  no fallbacks */
  border: var(--blocks-hairline) solid var(--blocks-rule);   /* :39  no fallbacks */
  border-inline-start: 2px solid var(--blocks-callout-edge,
    var(--blocks-rule-strong, currentColor));                /* :47  correct */
  border-radius: var(--blocks-radius-3);                     /* :47  no fallback */
}
```

`callout.css:39` is **the only `border: var(--blocks-hairline) …` in the whole
kit with no inline fallbacks** — a grep of all 28 stylesheets returns 30 other
uses and every one carries `, 1px` and a colour fallback. With tokens.css absent
both declarations are invalid at computed-value time: padding resets to `0` and
the enclosing hairline resets to `none` on three sides. (The 2px accent edge
survives, because its fallback chain terminates in `currentColor` — so the
partial-adoption failure is an edge-only box with text against its border, not a
borderless one.) `callout.css:91` (`margin-block: 0 var(--blocks-space-3)`) and
`:86` (`gap: var(--blocks-space-2)`) go the same way, so the glyph and the word
collide.

`footnote-preview.css:357` and `:360` have the same shape:
`padding: var(--blocks-space-4) var(--blocks-space-5)` and
`border-radius: var(--blocks-radius-3)` with no fallbacks, on a floating panel —
text touches the popover edge. (Its `border` at :359 *is* fallback-guarded.)

**Fix.** Add the fallbacks the later waves use:
`padding: var(--blocks-space-4, 1rem) var(--blocks-space-5, 1.25rem)`,
`border: var(--blocks-hairline, 1px) solid var(--blocks-rule, CanvasText)`,
`border-radius: var(--blocks-radius-3, 8px)`, `gap: var(--blocks-space-2, 0.5rem)`.
Then lift disclosure's "FALLBACKS, and which consumption sites carry them"
paragraph into conventions §2 as the stated rule: **shorthands and geometry
always; inherited properties and transitions never.**

---

### 2.11 MAJOR — `--blocks-motion-scale` carries two different inline fallbacks for one role, and the `0` side documents the argument the `1` side violates

**`annotated-image.css:236`, `lightbox.css:341`** (fallback `0`) ·
**`embed.css:161`, `narration.css:226,230,643,647,873,879,1003,1007`,
`product-card.css:122,127`** (fallback `1`)

`tokens.css:196` declares `--blocks-motion-scale: 1` and `:422` zeroes it under
reduced motion. Consumption sites split 2 vs 9. `annotated-image.css:223-225`
states the reason for `0`:

> The scale is decorative travel composed from `--blocks-motion-scale` (fallback
> 0: with tokens.css absent the safe failure is a disc that does not grow, never
> one that grows for a reader who asked for no motion).

The nine `1` sites animate for a reduced-motion reader whenever tokens.css is
absent — exactly the partial-adoption scenario conventions §2's fallback rule
addresses (a consumer who copied a skin through the registry without installing
core's tokens.css). It is also the same reasoning DECISIONS entry 11 already
applied to the narration meter beat ("a 560ms literal would satisfy partial
adoption by animating five infinite loops at full speed for reduced-motion users
whenever tokens.css is absent") — and narration is one of the three components on
the `1` side.

**Fix.** Standardise on `0` and record it in conventions §3 beside the existing
motion-scale paragraph: with the token layer absent there is no reduced-motion
signal reaching the CSS at all, so identity is the only safe resolution. Change
the nine sites.

---

### 2.12 MAJOR — the "opens in a new tab" announcement is six strings under two key names with three whitespace contracts

**`prose/strings.ts:88-102`** · **`link-list/guards.ts:80`** ·
**`call-to-action/guards.ts:159`** · **`product-card/guards.ts:115`** ·
**`packages/core/src/behaviors/embed.ts:188`** ·
**`packages/core/src/behaviors/narration.ts:285`**

| Site | Value | Space lives in |
|---|---|---|
| `link-list/guards.ts:80` | `" (opens in a new tab)"` | the string |
| `call-to-action/guards.ts:159` | `" (opens in a new tab)"` | the string |
| `product-card/guards.ts:115` | `" (opens in a new tab)"` | the string |
| `prose/strings.ts:102` | `" (opens in a new tab)"` | the string |
| `embed.ts:188` | `"(opens in a new tab)"` | the **markup** (`Embed.astro:373`, `<span …> {newTab}</span>`; built output confirms `> (opens in a new tab)</span>`) |
| `narration.ts:285` | `", opens in a new tab"` under key **`newTabNote`** | the string, different phrasing |

`prose/strings.ts:92-99` documents the contract as normative:

> **THE LEADING SPACE IS LOAD BEARING** and must survive translation. … without
> the space a reader hears "littlelink.io(opens in a new tab)" as one word.

Concrete failure: a translator writes one localized string and applies it across
components. `" (s'ouvre dans un nouvel onglet)"` into `<Embed>` renders a double
space in the accessible name; embed's spaceless form into `<LinkList>` reproduces
exactly the word-run defect prose/strings.ts warns about. Narration's key is not
discoverable from the other five at all.

Secondary: link-list, call-to-action and product-card stamp
`data-blocks-part="…-new-tab"` on the span; embed (`class="blocks-embed__newtab"`)
and narration (`Narration.astro:200`, bare `class="blocks-visually-hidden"`) stamp
none — conventions §5.

**Fix.** One contract — the documented one, space in the string. Rename
narration's `newTabNote` → `newTab` with the parenthetical form, move embed's
space out of `Embed.astro:373` into the default, add the missing
`data-blocks-part` on both spans, and state the contract once in conventions §6.

---

### 2.13 MAJOR — three prop names for heading level and four for the heading's text; no two of the five heading-bearing components share a pair

| Component | Level prop | Text prop |
|---|---|---|
| `tabs/Tab.astro:51` | `level` | (the heading is document text) |
| `call-to-action/CallToAction.astro:102` | `level` | `heading` (:97) |
| `product-shelf/ProductShelf.astro:127` | `headingLevel` | `heading` (:121) |
| `subscribe/Subscribe.astro:135` | `headingLevel` | `title` (:120) |
| `product-card/ProductCard.astro:168` | `headingLevel` | `name` (:140) |
| `table-of-contents/TableOfContents.astro:94` | `labelLevel` | `label` (:81) |

The guard messages prove they are one concept: `call-to-action/guards.ts:397`
("The level is the page's to choose, not the card's… a heading that skips a level
is a hole in the document outline (WCAG 1.3.1)") and
`product-card/guards.ts:356` ("A card must not dictate the page outline, so the
level is yours…"). An author who learns one cannot guess the next, and any typed
wrapper over the kit special-cases all five.

**Fix.** Standardise on `headingLevel` (the majority, and unambiguous next to
tabs' `level`, which reads as nesting level), and pick one noun for the text —
`heading` is the least overloaded, since `label` already means "accessible name"
elsewhere in the kit and `title` already means "visible display title" in
narration/playground. **This is a breaking rename and the window closes at
publish.**

---

### 2.14 MAJOR — table-of-contents ships under a short name nothing else in the kit uses, recorded nowhere

**`packages/core/src/behaviors/table-of-contents.ts:203`** ·
**`registry/src/astro/table-of-contents/TableOfContents.astro`** ·
**`registry/src/astro/table-of-contents/table-of-contents.css`**

```
table-of-contents.ts:203   const TAG_NAME = "blocks-toc";
parts (10)   toc, toc-body, toc-disclosure, toc-index, toc-item,
             toc-label, toc-link, toc-list, toc-panel, toc-summary
tokens (16)  --blocks-toc-*
```

Conventions §5 says custom elements are `blocks-<component>` and every themeable
element carries `data-blocks-part="<component>-<part>"`. The component is
`table-of-contents` in the directory, the registry item and the doc. All 25 other
components use their full name. `grep -c "blocks-toc" DECISIONS.md docs/conventions.md`
returns **0 and 0** — the abbreviation is not recorded as a decision, so a later
pass has no way to tell it apart from a slip.

**Fix.** Either rename to `blocks-table-of-contents` / `table-of-contents-*` /
`--blocks-table-of-contents-*`, or add a DECISIONS entry stating `toc` is the
deliberate short name and amending conventions §5 to allow a recorded short
alias. The worst outcome is leaving it as an unexplained exception the next
component copies at random. (Three other components abbreviate their token
prefixes — see §3.2.)

---

### 2.15 MAJOR — `@blocks-md/core`, the kit's only runtime dependency, is absent from llms.txt and has no package doc

**`llms.txt:35-39`** · **`docs/packages/`** · **`packages/core/package.json`**

```
## Packages

- [@blocks-md/rehype](…)
- [@blocks-md/remark](…)
- [@blocks-md/specimens](…)
```

`ls docs/packages/` → `rehype.md remark.md specimens.md`. No `core.md`. Meanwhile
**26 of 26** registry items declare `"dependencies": ["@blocks-md/core"]`
(verified programmatically), every doc's Install section instructs
`pnpm add @blocks-md/core` and `@import "@blocks-md/core/styles/blocks.css"`, and
`llms.txt:5` describes core in the intro prose — so the omission is from the
machine-readable link list only, which is the part an agent follows.

**Fix.** Write `docs/packages/core.md` following the other three's frontmatter
shape, documenting the exports map already in `packages/core/package.json`
(`./styles/blocks.css`, `./styles/tokens.css`, `./styles/base.css`,
`./behaviors/*`), the layer-order contract, the `data-blocks-ready` gate, and the
`sideEffects` rule from DECISIONS 9. Add it as the **first** entry under
`## Packages`.

---

### 2.16 MAJOR — the `@blocks` registry namespace is never configured or documented, so the install command in all 26 docs cannot resolve

**every `docs/components/*.md` Install section** · **`registry/package.json`** ·
**`.github/workflows/release.yml`**

All 26 docs print `npx shadcn@latest add @blocks/<name>` (verified: the command
matches the frontmatter `name` in 26/26). shadcn 3.x resolves a namespaced item
only via a `registries` entry in the **consumer's** `components.json` mapping
`@blocks` to a URL template. Grepping the whole documentation surface for that
setup returns nothing:

```
$ grep -rn 'components\.json|"registries"|/r/{name}' docs/ README.md AGENTS.md \
        DECISIONS.md llms.txt registry/ apps/ packages/
(no output)
```

There is also no build step emitting per-item JSON to a servable path —
`registry/package.json` has one script, `"check": "tsc --noEmit -p ."`, and items
live at `registry/items/<name>.json`, not a hosted `/r/<name>.json`.
`llms.txt:5` carries a caveat for the *docs-site* URLs but none for the install
command.

**Fix.** Either (a) add the one-time consumer setup to every Install section —
`{ "registries": { "@blocks": "https://blocks.md/r/{name}.json" } }` — plus a
registry build script that writes the items to that path; or (b) until hosting
exists, extend the llms.txt:5 caveat to cover the install command and add the
same line to README's Status section, so an agent does not burn a turn on
`Unknown registry @blocks`. Record whichever in DECISIONS — the journal has no
registry-hosting entry (entry 2 stops at "shadcn-CLI-3.0-compatible registry").

---

### 2.17 MAJOR — no CI guard over the distribution surface; the kit's build-error philosophy stops at the component boundary

**`.github/workflows/ci.yml`**

Three verification steps: `pnpm check` (astro check + tsc),
`pnpm --filter @blocks-md/playground build`, and `pnpm lint` — the last carrying
`continue-on-error: true`. Nothing validates registry ↔ item sync, `files[].type`
conventions, §9 section/frontmatter completeness, llms.txt ↔ frontmatter, or the
docs-field pointer. **That is why every finding in §3.5 exists undetected in a
shipped tree.** It contradicts AGENTS.md non-negotiable #6 and conventions §8.

Every check that produced §3.5 is ~40 lines of Node against files already in the
repo and runs in well under a second.

**Fix.** Add `scripts/check-distribution.mjs` as a blocking CI step:
(1) deep-equal each `registry/items/<n>.json` against its `registry.json` entry
ignoring `$schema`; (2) assert every `files[].path` exists and its `type` follows
`.astro → registry:component`, everything else → `registry:file`; (3) assert each
doc has the 7 §9 sections and 5 frontmatter keys, and the literal Props/Theming
table headers; (4) assert llms.txt title+description equal the frontmatter
verbatim; (5) assert every item's `docs` string contains `docs/components/<name>.md`;
(6) assert every `data-blocks-part` in a component's source appears in its doc.
Messages name the file and print the fix, per §8.

---

## 3. Consistency debt

Divergences worth unifying, grouped by theme. None breaks a page today.

### 3.1 One helper, several shapes (packages/core)

- **Two `mergeStrings` shapes that provably disagree.** *(minor)* Twelve
  implementations iterate the **layer's** entries and gate on `key in defaults`
  (Shape A, e.g. `narration.ts:297-309`); four iterate the **defaults'** keys and
  read `overrides[key]` (Shape B: `annotated-image/guards.ts:107`,
  `link-list/guards.ts:91`, `product-card/guards.ts:127`,
  `product-shelf/guards.ts:75`). Executed against a shared input set
  (`node`, both real bodies transcribed):

  ```
  {play:'Go'}                        A: pause,play                B: pause,play         same
  {play:undefined}                   A: pause,play                B: pause,play         same
  {toString:'pwned'}                 A: pause,play,toString       B: pause,play         *** DIFFERENT ***
  {constructor:'x'}                  A: constructor,pause,play    B: pause,play         *** DIFFERENT ***
  {hasOwnProperty:'x'}               A: hasOwnProperty,pause,play B: pause,play         *** DIFFERENT ***
  Object.create({play:'inherited'})  A: play="Play"               B: play="inherited"   *** DIFFERENT ***

  A merged.toString typeof: string      A `${merged}` THREW: Cannot convert object to primitive value
                                        B `${merged}` => [object Object]
  ```
  `key in defaults` walks `Object.prototype`, so a `strings='{"toString":"…"}'`
  attribute writes an off-type key and makes the bag un-coercible; `overrides[key]`
  walks the *overrides'* prototype chain, so it picks up inherited values Shape A
  ignores. Neither is a live exploit — the JSON attribute path filters non-strings
  and nothing coerces a strings bag — but breadcrumbs, page-nav and call-to-action
  all call theirs "the one legal way to merge string layers", and there are two.
  **Fix:** move `mergeProseStrings<T>` (prose/strings.ts:253, already generic)
  into `shared.ts` as `mergeStrings`, harden `key in defaults` to
  `Object.hasOwn(defaults, key)`, and make the eight core helpers one-line
  wrappers. Registry copies stay duplicated (required — see §5) but should be
  regenerated from the same body.

- **Four helpers copied 8–12× inside one npm package.** *(minor)*
  `parseStrings` ×8 (before-after, carousel, embed, lightbox, narration,
  playground, subscribe, video — mechanically identical modulo comment style);
  `format` ×9 (six in core, plus prose/strings.ts:193, rehype/util/languages.ts:90,
  and video.ts:166 with a gratuitously narrower signature); `mergeXStrings` ×8 in
  core; and the SSR `BaseElement` stand-in ×12
  (`grep -c 'typeof HTMLElement === "undefined"' packages/core/src/behaviors/*.ts`
  → 12 files), each with the same ~9-line comment copied above it.
  `shared.ts` exports exactly three functions today. Registry duplication is
  justified (§5); this is not. ~350 lines collapse, and the merge-shape
  disagreement disappears with them.

- **`product-shelf`'s local `scrollRoom()` duplicates `overflowState()` and its
  justification is false.** *(minor)* `product-shelf.ts:265-276` says "A local
  read rather than a call into `overflowState`, because Home/End need `room` at
  the instant of the keypress and the last measurement may be a resize old." But
  `overflowState` is not a cache — it is a live layout read
  (`scroll-region.ts:160-161`) and already returns `room` as its first field. The
  structurally identical carousel Home/End guard proves it by doing the other
  thing (`carousel.ts:1060-1062`: `const state = overflowState(stage); if (!state.scrollable) return;`).
  Minor sibling divergence: carousel targets `stage.scrollWidth` (an over-target
  relying on `scrollTo`'s clamp) where product-shelf targets the exact
  `state.room`.

- **Three placeholder-substitution semantics.** *(minor)* Global regex (9 copies,
  e.g. `lightbox.ts:253-257`); `split/join` **with the rationale written**
  (`call-to-action/guards.ts:186-188`: "Every occurrence, so a reworded template
  that names the host twice still renders"); and **first-occurrence-only**
  (`annotated-image/guards.ts:122` `.replace("{number}", …)`,
  `product-card/ProductCard.astro:282` `.replace("{date}", …)`). CTA's comment is
  an explicit argument that the third shape is a defect, written in the same wave
  as product-card. A translator who names the date twice in `priceAsOf` gets one
  substitution and a literal `{date}` printed on the card.

- **`event.defaultPrevented` in 2 of 4 modified-click passthrough guards.**
  *(minor)* `embed.ts:456` ✅ · `table-of-contents.ts:693` ✅ ·
  `annotated-image.ts:279` ❌ · `video.ts:381` ❌. The missing *button* check is
  deliberate and documented on both sides that omit it (leave alone, §5);
  `defaultPrevented` is documented nowhere as optional, and its absence means
  those two act on a click an outer handler already cancelled.

- **Two debounce windows for one stated discipline.** *(nit)* DECISIONS 14
  describes both with the same sentence, but `lightbox.ts:155` names
  `ANNOUNCE_DELAY = 300` and `carousel.ts:631` uses a bare `}, 150)`. A reader
  stepping through the same set gets a 150ms collapse in the carousel and a 300ms
  collapse in the lightbox those images open into.

- **Six identical id sequencers.** *(nit, correct as-is)* before-after, carousel,
  lightbox, narration, playground, tabs — same 4-line body, three different names
  (`nextId`/`nextUid`/`nextGroup`), each on its own window-registry key with a
  distinct `TAG_NAME` prefix, so collision is impossible. Consolidation candidate
  only, if `shared.ts` is opened anyway.

- **`footnote-preview.ts:651` is the kit's only un-namespaced registry key.**
  *(nit)* `windowRegistry<string, State>("footnote-preview")` against eight
  namespaced siblings (`blocks-carousel/id-sequence`, `blocks-narration/coordination`, …).
  `shared.ts:56` instructs "Use namespaced keys, e.g. `"blocks-tabs/instances"`",
  and conventions §5 repeats it. The registry root is a `Symbol.for()` entry, so
  the Map is shared with anything resolving the same symbol; a generic key is the
  one entry a future module could collide with, and the collision would silently
  hand the newcomer the existing `State` and make `footnotePreview()` return early
  believing the listeners were installed. One-line private rename.

### 3.2 Naming that is not parallel (API surface — the pre-1.0 window)

- **Four abbreviated token prefixes** against 22 spelled out. *(minor,
  visual-pass relevant)* `--blocks-ba-*` (before-after, 7 knobs; `--blocks-ba-t`
  is set inline by the skin at `BeforeAfter.astro:180` and read by the behavior,
  so a rename touches both sides), `--blocks-annotated-*`,
  `--blocks-footnote-peek-*`, `--blocks-toc-*` (§2.14). footnote-preview is
  additionally self-contradictory: class prefix `.blocks-footnote-peek__*` vs
  parts `footnote-preview-panel-*` — the two hooks a themer reaches for disagree
  inside one component.
- **`-pad` vs `-padding`.** *(nit)* `--blocks-product-card-pad`,
  `--blocks-toc-row-pad` against `--blocks-call-to-action-padding`,
  `--blocks-subscribe-padding`, `--blocks-subscribe-field-padding`,
  `--blocks-prose-pre-padding`, `--blocks-link-list-row-padding`. Free to fix.
- **Two conventions for component-private custom properties.** *(minor)* figure
  and gallery mark theirs `--_figure-gutter` / `--_gallery-gutter` and say why
  (figure.css:223-226: "the underscore prefix marks it internal — not API");
  disclosure (`--blocks-disclosure-caret-size`, `-caret-box`, :175-176) and
  table-of-contents (`--blocks-toc-caret-box`, :559) do the same job under the
  **public** namespace. All three are absent from every doc — because they are
  not knobs — yet are indistinguishable from `--blocks-disclosure-caret`, which
  is. Verified: none is referenced outside its own file, so the rename is local.
- **`host` (link-list, product-card) vs `destination` (call-to-action).**
  *(minor)* Same `"show" | "off"` switch, same rationale; all three derive it with
  a byte-identical `displayHost()`, and DECISIONS 17 describes CTA's rule as
  "entry 16's link-list resolution, applied again". Part names diverge to match.
- **`data-blocks-part="disclosure-root"`** *(nit)* — the only `-root`-suffixed
  root part in the kit (all 25 others are the bare component name), and there is
  no bare `disclosure` part, so the one selector a consumer would guess matches
  nothing.
- **`variant` (carousel, subscribe, table-of-contents) vs `type` (callout).**
  *(nit)* All four select "which form am I" and stamp a `--<value>` modifier.
  `type` is also the one word that collides with a real HTML attribute, which
  matters on the hand-written path.
- **`start` carries three units under one name.** *(nit)* before-after = percent
  0–100 (before-after.md:115), carousel = 1-based index (carousel.md:169),
  embed = seconds (embed.md:138). Each is guarded, so nothing renders wrong —
  but `start={30}` means three different things.
- **Two `strings` API shapes.** *(minor)* Twelve export `defaultXStrings` +
  variadic `merge…(...layers)`; four export `X_STRINGS` + single
  `merge…(overrides?)` (annotated-image, link-list, product-card, product-shelf);
  prose is a third shape (`mergeProseStrings<T>` in its own `strings.ts`, where
  DECISIONS 16 established that zero-JS components host strings in `guards.ts`).
  The variadic shape is the majority and the only one that can layer a variant's
  copy under an author's.
- **Three components localise through a bare scalar instead of a `strings`
  object.** *(minor)* `callout/Callout.astro:71-86` bakes
  `label: 'Note' | 'Warning' | 'Insight'` into a `VARIANTS` record, overridable
  only through `label?: string` one call site at a time — so a 200-callout site
  has 200 places to translate three words, and the prop's other documented job
  (naming *this* aside) collides with its localisation job.
  `figure/Figure.astro:165` `longDescriptionLabel = "Extended description"` is the
  same shape. table-of-contents' `label` is recorded as deliberate (DECISIONS 16)
  and can stay — but conventions §6 should state the rule that produced these
  three so the next component does not invent a fourth mechanism.
- **Prop types not re-exported from the skin.** *(nit)* `Embed.astro`,
  `Narration.astro` and `Playground.astro` reference named types in `Props`
  (`EmbedProvider`, `Partial<EmbedStrings>`, `Partial<NarrationStrings>` — 33
  keys — `PaneName`, `Partial<PlaygroundStrings>`) and re-export **none**, so a
  consumer building a typed wrapper has to discover a second import path. Partial
  cases: lightbox exports `LightboxWheel`/`LightboxFit` but not `LightboxStrings`;
  carousel exports `CarouselSlide` but not `CarouselStrings`; video exports
  `VideoTrack` but not `VideoStrings`. With `exactOptionalPropertyTypes: true` a
  consumer writing `strings={maybe}` needs the exact type.
- **`priority` exists on four image components and has no equivalent on embed.**
  *(minor)* annotated-image, before-after, carousel and figure all take
  `priority?: boolean` and emit the same eager/high triple. `Embed.astro:290-291`
  and `ProductCard.astro:332-333` hardcode `loading="lazy"`. product-card
  documents its reason (cards are below the fold, there are several); embed does
  not, and a hero embed at the top of an article makes its self-hosted poster the
  page's LCP element with `loading="lazy"` forced on.
- **`figure`'s `parseAspect` bypasses its own `fail()` helper.** *(nit)*
  `figure/guards.ts:270-272` throws directly where its three siblings route
  through `fail()` (`gallery/guards.ts:94`, `carousel/guards.ts:239`,
  `embed/guards.ts:274`), so one of four otherwise-identical copies prints a
  differently shaped message and breaks the greppable prefix.

### 3.3 Card-plane and type-role geometry

See §4 — every item here is visual-pass relevant.

### 3.4 Two fallbacks that do not equal the token they stand in for

*(nit)* A mechanical diff of every `var(--blocks-X, <literal>)` in the 28
stylesheets against `tokens.css` finds exactly two non-colour mismatches:

- `subscribe.css:76` `var(--blocks-fs-title, 1.5rem)` — `tokens.css:74` declares
  `clamp(1.375rem, 1.24rem + 0.66vw, 1.75rem)`. `1.5rem` is inside the range but
  matches neither bound, so a partial-adoption subscribe card renders a fixed
  24px where the token gives 22–28px fluid.
- `footnote-preview.css:353` `var(--blocks-gutter, 1.25rem)` — `tokens.css:122`
  declares `clamp(1.25rem, 5vw, 2.5rem)`. `figure.css:230` and `gallery.css:194`
  spell the same fallback in full and are the precedent.

Every other size/space fallback in the kit is byte-equal to its token.

### 3.5 Docs, registry and llms.txt drift

All of these are what the missing CI guard (§2.17) would have caught.

- **`registry/items/callout.json`** types `callout.css` and `guards.ts` as
  `registry:component`; **`registry/items/footnote-preview.json`** types its
  `guards.ts` as `registry:lib` (while typing its own `.css` correctly). 24 of 26
  items type every non-`.astro` file `registry:file`. `docs/ROADMAP.md:949`
  records the convention: "component styles must live in component files —
  already true (css ships as `registry:file`)". Both carry explicit `target`
  paths so the CLI lands them today; the exposure is any consumer routing on
  `type` — which is what the v0 flow the ROADMAP plans around does. *(minor)*
- **`registry/items/footnote-preview.json`** is the only item whose `docs` field
  never names its canonical doc — it ends "(see the component doc)" where the
  other 25 end "Full doc: docs/components/<name>.md." The `docs` field is the
  agent-facing payload the shadcn MCP server surfaces at install time. *(minor)*
- **`registry/items/lightbox.json`** is the only media item without the `content`
  category (`["media"]` against eight siblings' `["media","content"]`), while its
  doc frontmatter agrees with the others. *(nit)*
- **llms.txt title drift, 9 of 26** (mechanically diffed): `Call to Action` /
  `Link List` / `Meta List` / `Page Nav` / `Product Card` / `Product Shelf` /
  `Pull Quote` / `Table of Contents` are Title Case in llms.txt and sentence case
  in docs+registry; **`prose` is the one that matters** — frontmatter
  `title: Prose hardening`, llms.txt `- [Prose]`, which drops the word that says
  what the component is. *(minor)*
- **llms.txt description drift, 3 of 26.** disclosure and video differ only in
  backtick fencing. **playground differs in content**: llms.txt:25 carries the
  security guarantee `(never allow-same-origin)` that
  `docs/components/playground.md:4` omits — so the index is more informative than
  the source it mirrors, and the registry `docs` field and any future MCP server
  (both fed from frontmatter) lose it. *(minor)*
- **`docs/packages/rehype.md:5` uses `kind: package`** where remark.md and
  specimens.md use `category: package`. Any generator reading one key produces
  nothing for the other side. *(minor)*
- **Usage import paths split 12 `@/` vs 14 `../`, and no `@/*` alias exists.**
  `tsconfig.base.json` has no `paths` key at all; `apps/playground/tsconfig.json`
  is `extends`/`include`/`exclude` only; Astro provides no `@/*` by default. So 12
  of 26 Usage examples do not resolve as written in a project built the way this
  repo builds. The split correlates exactly with quote style, i.e. it tracks
  authoring sessions, not intent. All 26 registry `target` paths agree on
  `src/components/blocks/<name>/…`, which is what the relative form matches.
  *(minor)*
- **`docs/ROADMAP.md` contradicts itself.** The Scoreboard is accurate (line 46:
  `| narration | … | **shipped** |`) but the narrative at :109-121 still has
  narration under `### In flight` with "**it was not in any audit's file list —
  run the same per-component audit before merge**" — work that is done and
  recorded as DECISIONS 10, 11 and 12. Line 732 marks Wave 4 `— SHIPPED
  (2026-08-11)`; lines 125/271/537/648 (Waves 1/2/3/3.5) carry no marker despite
  every component under them being shipped. Lines 56 and 478 still call the
  component `embed-facade`. ROADMAP is not in llms.txt and not linked from README
  or AGENTS.md, so reach is limited — to exactly the reader who would act on
  "run the audit before merge". *(minor)*
- **`README.md` Layout table omits 3 of the 4 shipped packages** (`packages/rehype`,
  `packages/remark`, `packages/specimens`) and `docs/packages/`. *(nit)*
- **`product-card.md:208/277` and `product-shelf.md:147/200`** use
  `| name | type | default | description |` and `| token | default | what it does |`
  where the other 24 use Title Case (`| Name | Type | Default | Description |`,
  `| Token | Default | Description |`). One authoring session wide (Wave 3.5).
  Conventions §9 specifies the columns but not the literal header text. *(minor)*
- **Keyboard-table headers take four shapes.** `| Key | Where | Behavior |`
  (majority) · `| Where | Key | Behavior |` (carousel.md) ·
  `| key | what it does |` (product-card.md) ·
  `| key | what it does | who provides it |` (product-shelf.md). *(nit)*
- **`figure.md` and `gallery.md` have no keyboard table at all** — the only two of
  26, against conventions §9's "keyboard table" requirement. gallery is genuinely
  inert and one sentence satisfies it; **figure is not** — it ships a native
  `<details>` long-description disclosure (`figure-details`/`figure-summary`) and a
  `zoom` prop that hands the image to the lightbox trigger, both keyboard-operable
  surfaces. *(nit)*
- **`docs/components/carousel.md:229`** omits `data-blocks-part="carousel-thumb-media"`
  from the Anatomy tree where `Carousel.astro:431-432` stamps it, while every
  sibling line in that tree prints its part. It was the *only* such omission
  across all 26 components. Consequence: a themer sizing carousel thumbnails
  writes `.blocks-carousel__thumb-media`, the class coupling the part attribute
  exists to prevent. *(minor, visual-pass relevant)*
- **`docs/components/product-shelf.md`** is the only doc whose Theming section
  carries no `[data-blocks-part=…]` CSS example, against conventions §9's
  "component-local tokens table **+ a data-part styling example**". It is also the
  doc where the example carries the most weight — the fade colour, the gap and
  the per-view fraction are exactly what a visual pass reaches for, and the prose
  warns "a fade in the wrong colour is a smear" with nothing worked out.
  *(minor, visual-pass relevant)*
- **`docs/components/lightbox.md` never mentions `--blocks-figure-radius`**, which
  `lightbox.css:65` consumes for the trigger's corner radius. `grep` returns 0 in
  lightbox.md. gallery.md:159 handles the identical situation correctly with a
  "see figure.md — shared knobs" row. Two-way and both visual: setting
  `--blocks-figure-radius` silently rounds every lightbox trigger, and a themer
  wanting a different trigger radius finds no knob and no explanation.
  *(minor, visual-pass relevant)*

### 3.6 The missing composition contract (the root cause of §2.1–§2.6)

`conventions.md` is normative about tokens, layers, PE, i18n, guards and the doc
template, and says **nothing** about component-to-component interaction. Across
all 26 component docs there are exactly two cross-component warnings —
`table-of-contents.md:186-189` (`:target` vs annotated-image under `history="push"`)
and `product-shelf.md:362` ("Do not nest a shelf inside another scroll container
on the same axis"). Every other Anti-patterns list is strictly component-local;
`tabs.md:246` forbids nesting a tab set in a tab panel but says nothing about the
far more common fence, figure, carousel or TOC target inside one.

The surface is small enough to write down — see the ownership table in §4.4.

**Fix.** Add a `## 11. Composition` section to `conventions.md` with three
normative rules and that table: (1) a behavior MUST NOT cache a fact about DOM it
does not own — recompute at use, or subscribe (§2.2's general form); (2) a
page-wide key binding MUST veto when the composed path crosses a modal or a
scroll container it does not own (§2.4, §2.5); (3) at most one modal top-layer
surface, and non-modal surfaces yield to it. Then add one "Composes with" line to
each doc naming what the component writes outside itself. Cheapest enforcement: a
playground page (`compose.astro`) putting a prose fence, a zoomable figure, a
carousel and a TOC target inside one tab set — every finding in §2.1–§2.5 would
have surfaced on the first keyboard pass over it.

### 3.7 Top layer: three surfaces, no yield rule

*(minor, visual-pass relevant)* Three components claim the top layer
independently — `lightbox.ts:928` (`<dialog>.showModal()`),
`footnote-preview.ts:219` (`root.popover = "manual"`, appended to `<body>`),
`narration.ts:1141` (FAB `popover="manual"`). No file, doc or DECISIONS entry
states an ordering or a yield rule; `narration.css:828`'s
`--blocks-narration-mini-z: 60`, documented at narration.md:260 as applying "on
the no-popover fallback path only (in the top layer, z-index is irrelevant)", is
the only acknowledgement anywhere that they coexist. A footnote preview opened by
hover survives, still `:popover-open` and still laid out, under a modal lightbox.
Chrome paints the dialog above it and the modal's inertness keeps it unreachable,
so nothing visibly breaks **today** — but nothing closed it either, and a single
Escape resolves both surfaces at once (`footnote-preview.ts:465-479` deliberately
does not `preventDefault` on Escape "because Escape may mean something to an outer
control too" — right reasoning, written before there was an outer control in the
kit to test it against). The pointer route is protected by accident:
`onPointerDown` (:507) closes the panel on any press outside a reference.

**Fix:** the missing normative sentence, not the code — add a "Top layer" section
to conventions.md (at most one modal surface at a time; non-modal top-layer
surfaces close or suppress themselves while a modal is open), then have
footnote-preview bail in `show()`/`onFocusIn` when `document.querySelector("dialog:modal")`
exists, and `hide()` when one appears.

---

## 4. For the visual pass

Everything here is a spacing, sizing, ink or rhythm decision a person should make
by eye — grouped so it can be worked component by component. The three
`visual_pass_relevant` items already covered above are §2.9 (captions), §2.10
(partial-adoption geometry) and §2.6 (carousel filmstrip), plus the three doc gaps
at the end of §3.5.

### 4.1 The single sharpest thing to look at: the caption role

| Component | Size | Ink | Gap above | Measure cap |
|---|---|---|---|---|
| figure | `fs-small` | `ink-dim` | `space-3` | `measure-caption` |
| gallery | `fs-small` | `ink-dim` | grid gap | `measure-caption` |
| video | `fs-small` | `ink-dim` | `space-3` | `measure-caption` |
| lightbox | `fs-small` | `ink-dim` | — | none |
| carousel | `fs-small` | `ink-dim` | **`space-2`** | `measure-caption` |
| annotated-image | **`fs-meta`** | `ink-dim` | `space-3` | `notes-measure` |
| prose-table | `fs-small` | **`ink-2`** — *documented: "this text is a NAME"* | `space-2` end | `measure-caption` |
| **embed** | **— inherits** | **— inherits** | `space-3` | `measure-caption` |
| **before-after** | **— inherits** | **— inherits** | `space-3` | `measure-caption` |
| playground | `fs-meta` (mono) | `ink-dim` | `0` — *documented reason* | — |

Measured in the built playground: figure `13px / rgb(161,161,166)`; embed
`17px / rgb(237,237,239)`; before-after `17px / rgb(237,237,239)`; carousel
`13px / rgb(161,161,166)`; annotated-image `12px`.

Three things to decide:

1. **embed and before-after inherit** where seven components pin (§2.9). On one
   page that is a 13px dim caption beside a 17px full-ink one for the same role.
2. **annotated-image's caption is `fs-meta`** (`annotated-image.css:340`) — a step
   below every other media caption, with no reason given in the file or the doc.
   Its own note list, which the same file calls *"the caption of an annotated
   image in everything but element name"* (`:256-257`), is set at `fs-small`
   (`:267`). So the figure's actual caption is the smallest text in its own
   component, one step below the notes it labels.
3. **carousel's caption gap is `space-2`** (`carousel.css:175`) where figure,
   video, embed, annotated-image and before-after all use `space-3`. The
   playground's `0` has a stated reason; carousel's has none. The tighter gap may
   well be right — the carousel caption sits under a thumbnail strip — it just is
   not written down. Worth eyeballing side by side.

### 4.2 Card-plane geometry: six components, four paddings, two edge colours, three radius stories

All six paint `--blocks-bg-raised` behind a hairline at `--blocks-radius-3`. What
differs, with no stated reason:

| Component | Outer padding | Knob? | Enclosing edge | Radius knob? |
|---|---|---|---|---|
| callout `:35, :39, :47` | `space-4` / `space-5` | no | `--blocks-rule` — **no fallbacks at all** | no |
| footnote-preview `:357, :359, :360` | `space-4` / `space-5` | no | `--blocks-ink-faint` | no |
| narration `:65, :66, :67` | `space-3` / `space-4` | no | `--blocks-rule` | no |
| product-card `:212, :90` | `space-3` | `-pad` | `--blocks-rule` | `-radius` |
| call-to-action `:40, :50` | `space-5` | `-padding` | `--blocks-rule` | `-radius` |
| subscribe `:56, :62-63` | `space-6` | `-padding` | **`--blocks-rule-strong`** | `-radius` |

- **Decide the card padding step.** `space-4`/`space-5` reads as the editorial
  default; `space-3` is the shelf-card density case; `space-6` is subscribe alone.
- **Subscribe's edge is a step stronger than every other card's.** The comment
  quotes the measured numbers ("light `#d2d2cc` 1.47:1 · dark `#33333a` 1.58:1")
  but never says *why*. It is a defensible choice — a card holding a control — it
  just is not written down.
- **footnote-preview's `ink-faint` edge** is defensible for the same reason
  narration.css:901 gives for its mini controls (a floating surface over unknown
  content), also unstated here.
- **Radius knob coverage splits three ways:** 8 components expose one (figure,
  embed, carousel, video, prose-pre, prose-table, subscribe, call-to-action,
  product-card, before-after); 6 hardcode `--blocks-radius-3` (callout,
  disclosure, footnote-preview, narration, playground, annotated-image).

### 4.3 Type roles, rhythm and target sizes

- **The uppercase micro-label role is set four ways.** All four are
  `fs-micro` + `tracking-micro` + `uppercase`; the ink and weight do not agree:

  | Part | Ink | Weight |
  |---|---|---|
  | `callout.css:95-107` `__label` | **`ink`** | **`semibold`** |
  | `call-to-action.css:94-105` `__badge` | `ink-2` | **`semibold`** |
  | `before-after.css:193-196` `__badge` | `ink-2` | — (400) |
  | `narration.css:102-106` `__badge` | **`ink-dim`** | — (400) |

  CTA's own comment says the badge "asks for the kit's text role explicitly (the
  callout's argument)" — it copies callout's reasoning and lands on a different
  ink and weight. The related *signpost* labels are further variants:
  page-nav `ink-faint`+medium, toc `ink-dim`+medium, playground pane-name
  `ink-faint`+medium. (meta-list's `fs-meta` deviation **is** documented — §5.)
  Suggested resolution: name two sub-roles — an **emphatic label** (callout,
  CTA badge) and a **quiet signpost** (page-nav direction, toc label, playground
  pane name, narration badge) — and move before-after's and narration's badges
  onto whichever they are. These sit side by side on the index page.

- **`text-underline-offset` takes four values for one role.** All nine sites pair
  it with `text-decoration-thickness: from-font`, so the offset is the only
  variable, and there is no token for it:

  ```
  0.15em  embed.css:268
  0.20em  call-to-action.css:271, pull-quote.css:182, video.css:191,
          narration.css:760, :793, :805
  0.22em  link-list.css:180, page-nav.css:175, product-card.css:275
  0.25em  breadcrumbs.css:162
  ```
  `breadcrumbs.css:29-31` reasons about its value in passing ("the underline drops
  from the UA's `auto` to 0.25em, which is 2.75px at `--blocks-fs-micro`"), which
  suggests the spread may be tuned per type tier. If so, write the mapping into
  conventions §2 (micro → 0.25em, meta/small → 0.22em, body/prose → 0.2em) and fix
  embed's 0.15em, which fits no tier. Otherwise add `--blocks-underline-offset`.

- **Root block margin is off-grid on two components.** 20 default to
  `var(--blocks-space-8, 2rem)`. `product-shelf.css:49` uses **`space-12` (3rem)**
  and `table-of-contents.css:81` uses **`space-10` (2.5rem)**, neither with a
  comment explaining the step — a shelf at 3rem beside a figure at 2rem is a
  visible difference. (`breadcrumbs` `space-10` end-only and `page-nav` `space-16`
  start-only are self-evidently correct — a trail at the top of a page, a footer
  at the foot — see §5.) **callout has no root margin at all** and **disclosure
  has one with no knob and no fallback** (§2.10, §3.1) — so a themer who moves
  `--blocks-space-8` moves 22 components, leaves disclosure at the old literal
  with no knob to reach, and leaves callout wherever the consumer hardcoded it.
  `callout.md:127` offers the remedy as a raw literal:
  `[data-blocks-part='callout'] { margin-block: 2rem }` — 2rem being exactly
  `--blocks-space-8`, so it does not track the scale.

- **narration is the only component sizing targets in px, and the only one
  drawing discs with `border-radius: 50%`.**
  `narration.css:706-707` and `:924-925` are `min-inline-size: 44px; min-block-size: 26px`;
  `:214-215` is `inline-size: 40px; block-size: 40px`. Everywhere else the same
  targets are rem — `2.75rem` (call-to-action:206, embed:295, video:123-124,
  product-card:265, and link-list/subscribe/toc) and `2.25rem` (figure:176,
  playground:232/311/334) — with `product-card.css:234-238` giving the reason:
  "44px at a 16px root and scales with the reader's font size, so the target
  clears WCAG 2.5.5 in EVERY configuration". narration's arithmetic and its 2.5.8
  spacing exceptions are correct; only the unit is out of family, and it changes
  rendered size for anyone with a non-16px root. Separately,
  `grep 'border-radius: 50%'` returns six hits, **all narration** (:217, :626,
  :636, :902, :950, :996) — while narration itself also uses
  `--blocks-radius-pill` at :365, :592, :928, and ten other components use the
  pill token exclusively. Identical rendering on a square box; one idiom.

### 4.4 The composition ownership map (§3.6's missing table)

Who writes where. Nothing in the kit records this today; it is what the
"Composes with" doc lines and conventions §11 should carry.

| Component | document/window listener | Top-layer surface | Writes DOM **outside** its own subtree | window registry key |
|---|---|---|---|---|
| narration | `document` **keydown (Space)**, ref-counted (:503) | FAB `popover="manual"` (:1141) | — | `blocks-narration/coordination`, `…/id-sequence` |
| footnote-preview | `document` pointerover/out/focusin/**keydown (Escape)**/pointerdown + `window` scroll(capture)/resize + `astro:before-swap` (:607-629) | panel `popover="manual"` appended to `<body>` (:219) | rewrites **every** `a[data-footnote-ref]` and `section[data-footnotes]` in the document (:543-589) | **`footnote-preview`** ← the only un-namespaced key |
| lightbox | `window` resize (only while open) | `<dialog>.showModal()` (:928) | wraps the `<img>` of **every** `.blocks-figure[data-zoom]` in the document in a `<button>` (:574-641); teardown unwraps them all (:1621) | `blocks-lightbox/id-sequence` |
| table-of-contents | `window` resize; `document` DOMContentLoaded; Escape on itself | — | sets `tabindex="-1"` + a stamp on every spied heading anywhere in the document; `preventDefault()`s its own rows' navigation (:724) | — |
| tabs | — | — | — but **caches** a snapshot of other components' focusability (:297) | `blocks-tabs/id-sequence` |
| scroll-region (prose-pre, prose-table, product-shelf) | — | — | — but **removes** the served `tabindex`/`role` other components read (:536-539) | — |
| carousel | — | — | — | `blocks-carousel/id-sequence` |
| before-after / playground / subscribe | — | — | — | `blocks-before-after/id-sequence`, `blocks-playground/id-sequence`, `blocks-subscribe/handlers` |
| embed / video / annotated-image / figure / gallery / callout / and the rest | — | — | — | — |

---

## 5. Deliberate — leave alone

Verified as recorded decisions or explicitly stated reasons. Do not "fix" these;
if one must change, append a DECISIONS entry first.

**Progressive enhancement and semantics**
- **lightbox serves nothing.** DECISIONS 14: the figure and gallery *are* the
  served content; serving a dead trigger is the shape §1.2 forbids.
- **figure and gallery ship no behavior and no `data-blocks-ready` gate.**
  DECISIONS 14 — there is nothing to gate.
- **No CSS in table-of-contents gates on `[data-blocks-ready]`.** DECISIONS 16
  records this as a verified property, not an omission.
- **tabs' strings surface is empty by construction.** DECISIONS 8 — every string
  is the document's own text; §6 is satisfied by containing none.
- **annotated-image has no strings object and no window registry.** DECISIONS 13,
  both verified properties.
- **tabs panels are `hidden="until-found"`, headings are boolean `hidden`.**
  DECISIONS 8, with the reason (revealing a heading prints the same word twice).
- **The prose scroll region's tab stop is SUBTRACTIVE; the carousel filmstrip's
  is ADDITIVE.** Both correct: the prose scroller is served, the filmstrip
  scroller only exists under `[data-blocks-ready]`. DECISIONS 16 governs the
  first only.
- **Gated subscribe content is absent from the DOM, not hidden in it.**
  DECISIONS 17, including why §1 reads the other way here.

**Tokens and CSS**
- **`--blocks-narration-meter-beat` carries NO raw-duration fallback.**
  DECISIONS 11 — a literal would animate five infinite loops at full speed for
  reduced-motion readers under partial adoption. This is the *opposite* of the
  general fallback rule and is deliberately so.
- **annotated-image's and lightbox's `--blocks-motion-scale, 0`** is the correct
  side of §2.11; the argument is written at `annotated-image.css:223-225`.
- **prose-table's caption is `ink-2`, not `ink-dim`** — documented in the file
  ("this text is a NAME").
- **meta-list's term is `fs-meta`, not `fs-micro`** — a documented deviation with
  a stated legibility reason (`meta-list.css:59-65`).
- **playground's caption gap is `0`** — "The figure's grid gap owns the space
  above the caption".
- **`--_figure-gutter` / `--_gallery-gutter` are un-namespaced** — explicitly
  marked internal at `figure.css:223-226`. These are the only non-`--blocks-`
  custom properties in the kit and that is intentional.
- **disclosure's `:where(.blocks-disclosure)` zero-specificity wrapper** — the
  comment above it argues for it ("any flow rule they write — layered or not,
  however specific — wins"). The missing *knob* and *fallback* are the finding;
  the `:where()` is not.
- **The narration scrub rail's `forced-color-adjust: none`.** DECISIONS 11.
- **`--blocks-rule` graded as non-text / exempt from text contrast.**
  DECISIONS 18, and the specimens suite asserts it.
- **`colour.ts` and tokens.css give different §13 answers for one illustrative
  colour.** DECISIONS 18 records the disagreement deliberately; resolving it
  silently loses the note. The published number is unaffected.

**API and duplication**
- **Registry-level duplication is required, not debt.** All 26
  `registry/items/*.json` declare `registryDependencies: []` (verified 26/26), so
  every installed item must stand alone: `displayHost()` ×3 (byte-identical),
  `fail()` ×26, and the per-component strings merges are correct as duplicates.
  Only the copies **inside `packages/core`** (§3.1) have no justification.
- **annotated-image and video omit the `button !== 0` check** in their click
  intercepts — documented on both sides (`annotated-image.ts:276-277`, `video.ts:380`:
  auxiliary clicks never fire `click`, so they pass by construction).
- **product-card hardcodes `loading="lazy"`** with its reason in the file
  (`ProductCard.astro:319`) — cards are below the fold and there are several.
  Embed's identical hardcoding is the finding (§3.2); this one is not.
- **callout's `label` prop doubles as a per-instance subject override**
  ("Known limit") — that job is legitimate and documented. Only its *second* job,
  localisation, is the finding.
- **table-of-contents' `label` is the visible text AND the landmark name**, so it
  needs no strings object. DECISIONS 16.
- **breadcrumbs' `-margin-block-end` and page-nav's `-margin-block-start` are
  one-sided knobs** at `space-10` and `space-16` — a trail sits at the top of a
  document and a footer at its foot.
- **The mini play button keeps its `title` tooltip.** DECISIONS 11 — supplemental
  to the hidden-span name, not the root `title` the anti-pattern forbids.
- **`remarkBlocks`'s runtime list does not see `rehypeTabs` output.**
  DECISIONS 18 records this as a known gap rather than patching it.
- **`playground` deliberately re-implements APG tabs** rather than reusing
  `behaviors/tabs` — four recorded collisions in its doc. DECISIONS 13.
- **`utility` is a legal registry category that nothing uses.** Conventions §9
  lists it; no item claims it. Not a defect.

---

## 6. Dropped claims

Findings from the raw sweeps whose evidence did not survive verification, plus
one that had already been fixed.

1. **"README overclaims screen-reader verification"** — **already fixed in the
   working tree, before this synthesis.** The quoted text ("per-component
   screen-reader support matrices — verified, dated, with known issues listed")
   no longer exists. `git diff README.md` shows it replaced with the opposite
   claim: "every row currently reads **not yet verified**, because no human has
   run those sessions yet." The claim was true when the docs lens swept; it is not
   true now. The *Layout table* half of that finding still holds and is kept as a
   nit in §3.5.

2. **"tabs' `panelIsStop` staleness is a keyboard-content-LOSS blocker"** —
   **downgraded blocker → major.** The mechanism is fully confirmed (§2.2) and it
   is live on the shipped `/markdown/` page. But the harm was overstated. In
   Direction A the panel loses a tab stop it should have; the content it holds is
   a fence that, by the very condition that triggered the demotion, has nothing
   left to scroll and nothing to activate. That is an APG deviation and a real
   defect, not lost content. Direction B (lightbox adding a button) yields one
   extra empty tab stop — an annoyance. Ranked as major and placed second.

3. **"callout loses its border under partial adoption"** — **narrowed.** The
   enclosing `border` shorthand (`callout.css:39`) does reset to `none`, but only
   on three sides: `border-inline-start` at `:47` carries a complete fallback
   chain terminating in `currentColor` and survives. The partial-adoption failure
   is an accent-edge-only box with text against its border, not a borderless one.
   The padding half of the finding is unchanged and is the more visible failure.

4. **"llms.txt titles drift for 10 of 26 components"** — **corrected to 9.**
   Mechanical diff of all 26 llms.txt entries against frontmatter returns exactly
   nine title mismatches and three description mismatches. Kept with the corrected
   count.

5. **"figure and gallery are the only docs whose Accessibility section lacks a
   keyboard table"** — **confirmed, but its premise was wrong.** They are indeed
   the only two with no table. The implied claim that the other 24 share a header
   is not true: carousel, product-card and product-shelf use three further header
   shapes. Kept, with the header variance added as a separate nit.

6. **"Six components ship no hand-written-markup guard"** — **the guard count is
   larger than stated, but the finding stands as scoped.** Thirteen components
   export no `assert*Markup`/`assert*Source` (adding breadcrumbs, embed,
   footnote-preview, lightbox, page-nav, playground, table-of-contents to the
   six). The finding is correctly scoped to the six that **publish a copy-whole
   block anyway** — verified against each doc's own text — and is kept at that
   scope. footnote-preview does ship `assertFootnotes`, which the lens's own regex
   counted and mine did not.

7. **Line numbers.** Several raw citations were off by a few lines
   (`CallToAction.astro:120` → `:102`, `footnote-preview.ts:220` → `:219`,
   `table-of-contents.ts:717-741` → `:724-741`, `embed.css:314` → `:327`,
   `Narration.astro:199` → `:200`). All corrected above against the working tree;
   none changed a conclusion.

8. **Not verified, reported as measured.** Three claims in the raw sweeps rest on
   in-browser measurements taken against copies of the compiled bundles in a
   scratch directory, which this pass did not re-run: the exact Chrome 148
   `defaultPrevented` readings for narration's Space veto (§2.4), the modal-dialog
   Space reading (§2.5), and the two-lightbox teardown sequence (§2.3). In each
   case the **code path** was verified line by line here and is unambiguous, so
   the findings stand on the source; the browser numbers are reported as the
   lenses gave them and are labelled as such.

---

*Generated by a read-only five-lens system review, 2026-08-11. `pnpm check` and
the playground build were not re-run by this pass; the package suites were
(444 tests, 0 failures).*
