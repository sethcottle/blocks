/*
  The kit's ONE horizontal-scroll-region implementation: the measurement, the
  arithmetic, and the promote/demote of a scroll container's tab stop and its
  accessible name.

  WHY THIS FILE EXISTS AS A FILE. Four components in the kit put content in a
  native scroll container and then have to answer the same two questions about
  it — is there anything to scroll right now, and if not, should this still be
  a tab stop. prose (tables, code fences) answered them first;
  product-shelf answers them identically; the carousel's filmstrip answers
  them from the other direction (see ADDITIVE below). Two copies of scroll
  arithmetic in one kit drift, and when they drift the one that is wrong is
  invisible: an off-by-one in a fractional-device-pixel comparison shows up as
  an edge fade painted over a scroller with nothing left to reveal, months
  later, in one component. So the arithmetic and the state machine live here
  once.

  IT IS A FUNCTION FIRST AND A BASE CLASS SECOND, and that split is what the
  fourth consumer forced. `attachScrollRegion()` is the whole machine —
  measurement, the four observation triggers, the promote/demote of the stop
  and its naming, the restore. `BlocksScrollRegion` is a custom element that
  calls it and nothing more, so prose and product-shelf keep subclassing.
  The carousel CANNOT subclass: one class is registered under one tag name,
  and <blocks-carousel> is also two tablist variants that are not scroll
  regions at all. Before this split it hand-rolled the machine around the
  arithmetic and drifted six measurable ways — a missing MutationObserver, a
  missing content-child ResizeObserver, no fonts.ready re-measure, two
  attribute writes per scroll frame with no change guard, an operating hint
  that was never hidden, and a second group nested inside the root carrying
  the root's own name. None of that is possible against a shared machine,
  which is the point of having one. (DECISIONS.md entry 17 recorded the
  relationship as "the shared base class carousel, prose and product-shelf now
  extend"; only two of the three ever did, and this is the file that makes the
  sentence true by another route.)

  WHAT THIS FILE DOES IS SUBTRACT, and that inversion is the whole design.

  A scroll container that only a pointer can reach fails WCAG 2.1.1: Chromium
  makes overflowing scrollers focusable on its own, Firefox and Safari
  historically do not, so a wide table, a long code line, or a shelf of cards
  becomes content a keyboard reader cannot get to. The fix is a tab stop on
  the scroller. The cost of the fix is that EVERY table, EVERY code block and
  EVERY shelf becomes a tab stop, including the narrow ones that have nothing
  to scroll — keyboard noise in the middle of an article, and the audit's
  complaint about the source components this port comes from.

  A build cannot tell the two apart. Whether content overflows is a fact about
  the reader's viewport, their font size, their zoom, and their window — all
  of which are unknown when the HTML is written and all of which change while
  they read. So the served HTML carries the SAFE SUPERSET: the scroller is a
  named, described tab stop, unconditionally, which is correct for every
  reader whose script never arrives and merely noisy for some. This file
  measures the element and REMOVES the stop (and, in lockstep, the name and
  the description that exist to explain it) when there is nothing to scroll,
  restoring them the moment there is.

  That direction is what keeps conventions §1 honest here. An "add the
  tabindex on enhancement" version would serve unreachable content to every
  no-JavaScript reader — a content-loss bug, not a cosmetic one — and it would
  serve a scroll region whose accessible name arrives late. Enhancement that
  can only remove an affordance cannot leave a reader worse off than the
  document did. (DECISIONS.md entry 16.)

  ADDITIVE (`additive: true`) IS THE ONE SHAPE THAT INVERTS SAFELY, and it is
  not an escape hatch from the paragraph above — it is the case where that
  paragraph's premise is absent. The carousel's filmstrip serves a plain
  vertical figure list and only BECOMES a scroll container under
  `[data-blocks-ready]` (carousel.css gates `overflow: auto hidden` on it), so
  the served document has no overflow to be unreachable, no scrollport, and
  nothing for a stop to do. Minting one when the strip overflows adds an
  affordance to a document that had none rather than removing one it had, and
  the served state stays exactly the complete figure list it was. What
  `additive` changes here is precisely two things: the operating hint is
  SERVED HIDDEN and revealed on promotion (the sentence it holds is false
  until both the script and the overflow exist — the subtractive rule below,
  "markup that shipped its hint hidden keeps it hidden", is the document's
  answer about ITS OWN content and would be the wrong answer about a sentence
  the document never got to make true), and the stop, the group and the name
  are `mint`ed rather than read off the served element. Demotion, the
  never-under-focus rule, the observers and the restore are the same code for
  both, which is the entire reason for sharing it.

  NEVER TWO GROUPS WITH ONE NAME (`handover`). A component whose ROOT is
  already the served named group — the carousel again: `<blocks-carousel
  role="group" aria-labelledby>` is what names the figure list before any
  script runs — cannot simply mint a second `role="group"` with the same
  `aria-labelledby` on the scroller inside it. That is one set of content
  inside two groups with one name, announced twice, permanently. So the
  naming is HANDED OVER instead: while the scroller is the tab stop it carries
  the role and the name, and the root stands down; the moment it stops being a
  tab stop the root takes them back. Exactly one named group in every state,
  and it is always the element a reader can actually land on — which is the
  lockstep rule below, not an exception to it.

  THE NAME, THE STOP, AND THE OPERATING INSTRUCTIONS TRAVEL TOGETHER.
  `role="group"` plus an `aria-labelledby` pointing at document text that
  already names the content, plus an `aria-describedby` pointing at the
  operating hint, are applied and removed in exactly the same step as
  `tabindex`. A group that explains a tab stop that does not exist is noise
  announced in front of the real content; a tab stop with no name is the
  defect the group exists to fix. Neither state is representable here because
  one function writes all four attributes.

  The hint ELEMENT moves with them, and that is not the same statement.
  Dropping `aria-describedby` unhooks the hint from the region, but the hint
  is visually hidden document text — present in the accessibility tree by
  design, which is the whole reason the kit prefers hidden spans to
  `aria-label` — so a reader browsing linearly would still meet "Scrolls
  sideways. While it is focused, the arrow keys scroll it." in front of
  something that does neither. That is the exact noise the lockstep exists to
  prevent, in the one channel an attribute toggle does not reach, and it is a
  FALSE statement rather than a redundant one. So demotion also puts the hint
  span behind `[hidden]` (restated at class specificity in every consuming
  stylesheet, conventions §1.3) and promotion takes it back out — but only
  when the served markup had it out to begin with. Markup that shipped its
  hint hidden keeps it hidden through every promotion, and gets that answer
  back on teardown: this file SUBTRACTS, and revealing content the document
  chose to hide is the one direction conventions §1 forbids. (The `additive`
  regions above are the stated exception and the reason the option exists at
  all: there the hidden hint is not the document's answer about its own
  content but a sentence the document could not make true, and teardown puts
  it back behind `[hidden]` where it was found.) A NAME span is
  deliberately NOT toggled by this file: "Rust code", "Power banks" is true of
  that content whether or not it scrolls.

  ONLY WHAT THE KIT CONTRIBUTED IS REMOVED. A pipeline may have described the
  `<pre>` itself (a line-numbers note, a diff legend); the skin appends the
  hint's id to that list rather than replacing it. Demotion therefore
  subtracts the hint's id from `aria-describedby` and keeps whatever the
  document already had, restoring the full list on promotion. The behaviour
  can tell the two apart because the hint marks itself (see the markup
  contract below) — without that, "remove the description" would silently
  delete a description the kit never wrote.

  NEVER DEMOTED UNDER FOCUS. If the reader is standing on the scroller when
  it stops overflowing (they resized, they zoomed out, a column collapsed),
  removing `tabindex` would drop focus to <body> mid-read. The demotion is
  deferred to the `blur` listener, which re-runs the same check the moment
  focus leaves — the discipline recorded for the narration FAB and the
  carousel filmstrip (DECISIONS.md entries 11 and 14).

  NO STRINGS OBJECT, and that is a verified property rather than an omission
  (conventions §6). Every word this file is involved with is served document
  text written by a skin — a caption, a heading, an operating hint — and this
  file only toggles REFERENCES to elements that are already in the document.
  There is nothing here for a translator to override, and markup that never
  served a hint simply has no description rather than an English one appearing
  from a bundle. Same shape as <blocks-tabs> (DECISIONS.md entry 8).

  NO WINDOW REGISTRY AND NO DOCUMENT LISTENERS, also verified rather than
  overlooked: this file mints no ids (skins serve every id they reference),
  installs nothing on `document`, and holds no module state, so two copies of
  core on one page have nothing to double-bind.

  A CUSTOM ELEMENT BASE, not a querySelectorAll loop at module scope — the
  same argument as every other behaviour here: a view-transition router swaps
  the body, a module runs once per document, and connectedCallback is the only
  re-init mechanism that cannot be forgotten. disconnectedCallback restores
  the served attributes wholesale, so an element a router lifts out and
  re-inserts passes back through served-complete. A consumer that already has
  its own element (the carousel) gets the same guarantee from
  `attachScrollRegion`'s handle: `destroy()` is the identical restore, called
  from that element's own disconnectedCallback.

  NOTHING IS REGISTERED HERE. This module defines no custom element name and
  runs no code at import time, which is why it does NOT appear in core's
  `sideEffects` list (DECISIONS.md entry 9's rule): a consumer who imports
  only `overflowState` gets the arithmetic and nothing else.

  THE CONTRACT WITH THE MARKUP IS TWO ATTRIBUTES, both explicit marks rather
  than guesses (a ".blocks-prose-table__scroll, pre" selector would silently
  pick the wrong box the first time a consumer restructured their markup):

  - `data-blocks-scroller` — the descendant that is measured and toggled. An
    element with no such descendant is left exactly as served.
  - `data-blocks-scroll-hint` — the operating-hint span, which is toggled
    with it. Markup that carries no such element simply has no hint to hide,
    and everything else behaves identically.
*/

import { prefersReducedMotion } from "./shared.ts";

/**
 * The attributes that are applied and removed in lockstep with the tab stop.
 *
 * `aria-label` is in the list although the kit's skins never emit one (names
 * are document text, conventions §5): hand-written and pipeline-generated
 * markup does emit it, and a name left behind on a demoted scroller would
 * announce a group that is no longer there.
 */
const TOGGLED_ATTRIBUTES = ["role", "aria-labelledby", "aria-describedby", "aria-label"] as const;

/** How far a scroller can move and where it currently is. */
export interface ScrollRegionState {
  /** Scrollable distance in CSS pixels: `scrollWidth - clientWidth`. */
  room: number;
  /** Whether there is genuinely anywhere to go (one pixel of slack). */
  scrollable: boolean;
  /** Parked at the inline start, in either writing direction. */
  atStart: boolean;
  /** Parked at the inline end, in either writing direction. */
  atEnd: boolean;
}

/**
 * How far a scroller can move and where it is, in START-DISTANCE space.
 *
 * `Math.abs` is the RTL accommodation: in a right-to-left scroller,
 * `scrollLeft` runs from 0 (at the inline start, the right edge) to negative
 * `room`, so the absolute value is the distance from the inline start in both
 * directions. One pixel of slack at each end: fractional scroll positions are
 * normal at fractional device pixel ratios, and an exact comparison leaves a
 * fade showing over a strip that has nothing left to reveal.
 */
export function overflowState(viewport: HTMLElement): ScrollRegionState {
  const room = viewport.scrollWidth - viewport.clientWidth;
  const fromStart = Math.abs(viewport.scrollLeft);
  return {
    room,
    scrollable: room > 1,
    atStart: fromStart <= 1,
    atEnd: fromStart >= room - 1,
  };
}

/**
 * THE INLINE REVEAL, carried from the source with the reason it has to
 * exist: on the inline axis Chromium reveals an element only when it is
 * ENTIRELY out of view and treats one with any sliver showing as already
 * visible — and a sliver is exactly what a fractional per-view puts at an
 * edge. The block axis is not like this, so only the inline axis is touched
 * and the browser's own vertical reveal is left alone.
 *
 * The padding is read from the computed style rather than restated, so this
 * and the edge fade stay on one number: whatever `scroll-padding-inline` is,
 * a focused item comes to rest clear of the fade by exactly that much.
 * `Math.min(over, short)` is the clamp for an item wider than the scrollport;
 * for any that fits, `over` is the smaller of the two and the clamp does
 * nothing.
 *
 * THE END SNAP is the carousel's correction over the gear shelf's version:
 * reveal parks an item one `scroll-padding-inline` short of the edge, so
 * focusing the LAST one would leave that much scroll room unspent, the
 * overflow check would read the strip as having somewhere left to go, and the
 * end fade would stay lit over a strip with nothing more to show (measured in
 * the source: 39px of room, focus on the ninth of nine thumbnails, scrollLeft
 * 39 short of the end by exactly the padding). Landing inside a padding's
 * width of either end therefore goes the whole way. All positions are handled
 * through the signed `scrollLeft` with RTL's negative range mapped explicitly,
 * so the snap works in both directions.
 */
export function revealInline(viewport: HTMLElement, element: HTMLElement, smooth: boolean): void {
  const pad = Number.parseFloat(getComputedStyle(viewport).scrollPaddingInline) || 0;
  const port = viewport.getBoundingClientRect();
  const box = element.getBoundingClientRect();

  const short = box.left - (port.left + pad);
  const over = box.right - (port.right - pad);
  const delta = short < 0 ? short : over > 0 ? Math.min(over, short) : 0;

  if (!delta) return;

  const room = viewport.scrollWidth - viewport.clientWidth;
  const rtl = getComputedStyle(viewport).direction === "rtl";
  const lower = rtl ? -room : 0;
  const wanted = Math.max(lower, Math.min(viewport.scrollLeft + delta, lower + room));
  const fromStart = Math.abs(wanted);
  const target = fromStart <= pad ? 0 : fromStart >= room - pad ? (rtl ? -room : room) : wanted;

  viewport.scrollTo({
    left: target,
    /* A LIVE media-query read at the moment of scrolling, never a cached
       boolean (conventions §3). */
    behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto",
  });
}

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist and
  `class X extends HTMLElement` throws at module-evaluation time, which would
  make this module unsafe to import from code that also runs server-side — a
  property every file in behaviors/ keeps (see ./shared). The stand-in base is
  never instantiated there: connectedCallback only exists in a browser, and
  the guarded defines in the consuming modules never run without
  customElements.
*/
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

/* ==========================================================================
   THE MACHINE

   One function, four observation triggers, one writer. Everything below the
   header's arguments is implemented here exactly once; the custom element at
   the foot of this file and <blocks-carousel>'s filmstrip are both callers.
   ========================================================================== */

/** What a caller hands the machine. */
export interface ScrollRegionInit {
  /**
   * The element that carries the state hooks (`data-scrollable`,
   * `data-overflow-start`, `data-overflow-end`) — the component root a
   * stylesheet selects on, not the scroller.
   */
  root: HTMLElement;
  /** The measured scroll container: the box whose `scrollWidth` exceeds its
      `clientWidth`, and the element that becomes the tab stop. */
  scroller: HTMLElement;
  /** The operating-hint span, when the markup has one. Toggled behind
      `[hidden]` in lockstep with the stop; never invented here. */
  hint?: HTMLElement | null;
  /**
   * Attributes enhancement MINTS on the scroller on top of whatever the
   * served markup already carried — the additive case's `role`, name and
   * `aria-describedby`. `aria-describedby` is a token list, so a minted id is
   * appended to a served description rather than replacing it; every other
   * attribute is an override.
   *
   * The served-superset callers (prose, product-shelf) mint nothing: their
   * markup ships the whole set and this file only ever takes it away.
   */
  mint?: Readonly<Record<string, string>>;
  /**
   * The element that holds this region's naming while the region is NOT a tab
   * stop — a component root the served document already named.
   *
   * Every attribute in {@link mint} that this element also carries is handed
   * to the scroller for exactly as long as the scroller is the tab stop, and
   * handed back on demotion and on teardown. Without it, a root that is
   * already `role="group" aria-labelledby="…"` would end up wrapping a second
   * group with an identical accessible name: one set of content, two groups,
   * announced twice, forever. See the header.
   */
  handover?: HTMLElement | null;
  /**
   * The region's stop, naming and hint are enhancement's rather than the
   * document's, because the served markup was not a scroll container at all
   * (the carousel's filmstrip; see the header). Promotion then reveals a hint
   * the document served hidden, and teardown puts it back behind `[hidden]`.
   */
  additive?: boolean;
  /**
   * Hook: react to a fresh measurement. Runs on EVERY update — scroll, resize,
   * mutation, blur — before the promote/demote step returns early, so a caller
   * syncing pointer controls from `atStart`/`atEnd` sees every change even when
   * the tab stop's state did not move.
   */
  measured?: (state: ScrollRegionState) => void;
  /**
   * Hook: put back anything the caller changed in the document that this file
   * does not know about. Runs inside {@link ScrollRegionHandle.destroy} after
   * the listeners are released and BEFORE the served attributes go back on, so
   * the scroller is still measurable here.
   */
  detach?: (scroller: HTMLElement) => void;
}

/** What the machine hands back. */
export interface ScrollRegionHandle {
  /** Aborted by {@link destroy}. A caller that hangs its own listeners off it
      needs no teardown code of its own. */
  readonly signal: AbortSignal;
  /**
   * Measure and write. The machine's own triggers call it; a caller calls it
   * once when its own listeners are in place, so anything they derive from the
   * first measurement (a step button's disabled state) is right on the first
   * paint rather than one frame late.
   */
  update(): void;
  /** Release everything and restore the served document. Idempotent. */
  destroy(): void;
}

/** `aria-describedby` is a token list; two sources of ids merge into one. */
function mergeIds(served: string, minted: string): string {
  const ids = served.split(/\s+/).filter((id) => id !== "");
  for (const id of minted.split(/\s+/)) {
    if (id !== "" && !ids.includes(id)) ids.push(id);
  }
  return ids.join(" ");
}

/**
 * Attach the shared scroll-region state machine to `scroller`.
 *
 * Every argument for why it behaves the way it does is in this file's header;
 * this function is that argument in code.
 */
export function attachScrollRegion(init: ScrollRegionInit): ScrollRegionHandle {
  const { root, scroller, hint = null, handover = null, additive = false } = init;

  /* The toggled attributes that were present in the SERVED HTML, with their
     served values. Only these are ever re-applied on teardown: the behaviour
     restores the document, it does not invent one. */
  const served = new Map<string, string>();
  for (const attribute of TOGGLED_ATTRIBUTES) {
    const value = scroller.getAttribute(attribute);
    if (value !== null) served.set(attribute, value);
  }

  /* What promotion writes: the served superset, plus whatever the caller
     mints on top of it. */
  const promotedAttributes = new Map(served);
  for (const [attribute, value] of Object.entries(init.mint ?? {})) {
    const existing = promotedAttributes.get(attribute);
    promotedAttributes.set(
      attribute,
      attribute === "aria-describedby" && existing !== undefined
        ? mergeIds(existing, value)
        : value,
    );
  }

  /* The naming the region takes over while it is the tab stop — see the
     header's NEVER TWO GROUPS WITH ONE NAME. Read once, at attach, so the
     values handed back are the document's own. */
  const handedOver = new Map<string, string>();
  if (handover !== null && handover !== scroller) {
    for (const attribute of promotedAttributes.keys()) {
      const value = handover.getAttribute(attribute);
      if (value !== null) handedOver.set(attribute, value);
    }
  }

  /* The served `tabindex`, or null when the markup shipped without one — the
     additive and hand-written cases, where a stop is minted while the content
     overflows and removed again with everything else. */
  const servedTabIndex = scroller.getAttribute("tabindex");
  /* Whether the hint shipped hidden, so teardown restores the document's own
     answer rather than this file's. */
  const servedHintHidden = hint?.hasAttribute("hidden") === true;
  const hintId = hint?.id ?? "";

  /* Whether the stop and its naming are currently applied, so a scroll event
     that changes nothing writes nothing. `null` until the first measurement,
     which always writes: the served state may or may not already be the right
     one. */
  let promoted: boolean | null = null;
  let destroyed = false;

  const update = (): void => {
    if (destroyed) return;

    const state = overflowState(scroller);

    /* Theming hooks on the root, documented as public API: a consumer that
       wants an edge fade or a "scroll for more" cue has the state without
       writing any script of their own. They exist only while this behaviour
       is attached, which is what makes anything hung off them ready-gated by
       construction (conventions §1.2). */
    root.toggleAttribute("data-scrollable", state.scrollable);
    root.toggleAttribute("data-overflow-start", state.scrollable && !state.atStart);
    root.toggleAttribute("data-overflow-end", state.scrollable && !state.atEnd);

    init.measured?.(state);

    /*
      Every write below is guarded on a state CHANGE, which matters because
      this function runs on every scroll event: `toggleAttribute` above is
      already a no-op when the attribute is where it should be, but
      `setAttribute` is not — it mutates, and a mutation per scroll frame
      means a MutationObserver storm (not this file's, which watches children
      and not attributes, but every one a consumer or an extension installed)
      and an accessibility-tree recalculation for a region whose semantics
      did not change. Reading layout in a scroll handler that writes nothing
      is also cheap, because nothing has invalidated it.
    */
    if (state.scrollable) {
      if (promoted === true) return;
      promoted = true;

      for (const [attribute, value] of promotedAttributes) {
        scroller.setAttribute(attribute, value);
      }
      /* The served value wins where there is one; "0" is minted only for
         markup that shipped no stop at all, and only while the content
         genuinely overflows — a repair of the 2.1.1 failure, not an
         invention. */
      scroller.setAttribute("tabindex", servedTabIndex ?? "0");
      /* One named group, and it is the thing the reader lands on. */
      for (const attribute of handedOver.keys()) handover?.removeAttribute(attribute);
      /*
        The instructions are true again, so they are readable again — unless
        the document served them hidden AND the document is the authority on
        that (see `additive` and the header). This file SUBTRACTS: un-hiding a
        hint the markup deliberately shipped behind `[hidden]` would be
        enhancement revealing content, the one direction conventions §1
        forbids, and it would do it on the very first update after attach.
      */
      if (additive || !servedHintHidden) hint?.removeAttribute("hidden");
      return;
    }

    /* Nothing to scroll. The stop, the group, the description, and the
       sentence describing how to drive it go together — but never out from
       under the reader standing on them. */
    if (document.activeElement === scroller) return;
    if (promoted === false) return;
    promoted = false;

    for (const attribute of promotedAttributes.keys()) {
      /*
        `aria-describedby` is the one attribute this file does not
        necessarily own outright: the skin appends the hint's id to a
        description the pipeline may already have written on the same
        element, and an additive caller mints its id beside one. Removing the
        whole list would delete that description on every block that happens
        to fit. Subtract the hint's id; keep the rest; remove the attribute
        only when nothing else was in it.
      */
      if (attribute === "aria-describedby" && hintId !== "") {
        const kept = (served.get(attribute) ?? "")
          .split(/\s+/)
          .filter((id) => id !== "" && id !== hintId);
        if (kept.length > 0) {
          scroller.setAttribute(attribute, kept.join(" "));
          continue;
        }
      }
      scroller.removeAttribute(attribute);
    }
    scroller.removeAttribute("tabindex");
    for (const [attribute, value] of handedOver) handover?.setAttribute(attribute, value);
    hint?.setAttribute("hidden", "");
  };

  const aborter = new AbortController();
  const { signal } = aborter;

  /* Scroll position decides the two edge attributes, not the tab stop, so
     this listener is passive: it never calls preventDefault and must not
     delay the scroll it is reporting on. */
  scroller.addEventListener("scroll", update, { passive: true, signal });

  /* The deferred demotion — see the header. `blur` does not bubble, so it is
     bound on the scroller itself. */
  scroller.addEventListener("blur", update, { signal });

  /*
    Both boxes, because either one can change the answer independently:
    the scroller's own width is `clientWidth`, and the content's width is
    `scrollWidth`. A table reflows its columns when the window changes, so
    the content box moves on its own; a <pre> does not reflow at all, so
    only the scrollport can change.
  */
  const resizeObserver = new ResizeObserver(update);
  resizeObserver.observe(scroller);
  const content = scroller.firstElementChild;
  if (content !== null) resizeObserver.observe(content);

  /*
    AND A MUTATION OBSERVER, because the pair above has a hole with the
    prose component's name on it. ResizeObserver reports boxes, and per its
    specification it skips a non-replaced INLINE box entirely — which is
    what a code block's <code> is. So for <blocks-prose-pre> the observed
    child reports nothing, and the scroller itself is a block whose width
    is its container's: content that grows inside it (client-side syntax
    highlighting arriving after load — Prism, highlight.js, shiki-web, the
    dominant markdown-pipeline setup — a highlighter stylesheet injected
    after `document.fonts.ready` has already resolved, Firefox's "zoom text
    only", a raised default font size) changes `scrollWidth` and NO
    observed box at all.

    Measured in Chrome against the compiled module, a 300px-wide <pre>
    whose <code> was rewritten after enhancement. Without this observer:
    demoted correctly on load (tabindex null, role null), then
    scrollWidth 3131 against clientWidth 300 with the stop, the group and
    the name STILL removed — the exact WCAG 2.1.1 hole this file exists to
    close, reinstated silently, with a pointer scroll as the only remaining
    path back. With it: the same mutation re-promotes (tabindex 0, role
    group, name and hint back). Watching the subtree closes the hole for
    every source of the change at once, including hand-written markup whose
    first child is a text node, a card list a client-side filter shortens,
    and — for the carousel's filmstrip, whose slides are each a fraction of
    the scrollport and so change no observed box when the set is filtered —
    the whole strip.

    Attributes are deliberately NOT observed: `update` writes attributes on
    this very scroller, and observing them would feed its own writes back
    into itself. childList/characterData records are batched per microtask,
    so a highlighter that rewrites a whole block re-measures once.
  */
  const contentObserver = new MutationObserver(update);
  contentObserver.observe(scroller, { childList: true, subtree: true, characterData: true });

  /*
    A webfont swap changes how wide the content is without changing any
    observed box — the classic way a code block silently gains or loses
    its overflow after the observers have already reported. One extra
    measurement when the document's fonts settle costs nothing and cannot
    fire against a torn-down region: `destroyed` is checked inside `update`.
  */
  if (typeof document !== "undefined" && document.fonts !== undefined) {
    void document.fonts.ready.then(update);
  }

  const destroy = (): void => {
    if (destroyed) return;
    destroyed = true;

    aborter.abort();
    resizeObserver.disconnect();
    contentObserver.disconnect();

    /* The caller puts its own served state back first, while the scroller is
       still in hand. */
    init.detach?.(scroller);

    /* The full inverse: every attribute this file minted off, every served
       attribute back on, so the element leaves in the state the document
       shipped it in and re-enhances cleanly if a router puts it back. */
    for (const attribute of promotedAttributes.keys()) {
      if (!served.has(attribute)) scroller.removeAttribute(attribute);
    }
    for (const [attribute, value] of served) {
      scroller.setAttribute(attribute, value);
    }
    if (servedTabIndex === null) {
      scroller.removeAttribute("tabindex");
    } else {
      scroller.setAttribute("tabindex", servedTabIndex);
    }
    for (const [attribute, value] of handedOver) handover?.setAttribute(attribute, value);
    /* Including the hint's own visibility: the served document decides
       whether its operating instructions are readable, not this file. */
    hint?.toggleAttribute("hidden", servedHintHidden);

    root.removeAttribute("data-scrollable");
    root.removeAttribute("data-overflow-start");
    root.removeAttribute("data-overflow-end");
  };

  return { signal, update, destroy };
}

/* ==========================================================================
   THE ELEMENT

   The served-superset consumers: prose (tables, code fences) and
   product-shelf. Nothing here is a second implementation of anything above.
   ========================================================================== */

/**
 * The shared base class. Not registered under a tag name of its own;
 * subclasses in prose.ts and product-shelf.ts are what documents contain.
 */
export class BlocksScrollRegion extends BaseElement {
  private region: ScrollRegionHandle | null = null;
  private scrollerElement: HTMLElement | null = null;

  /** The measured scroll container, or null while detached. Subclasses read
      it in their own listeners; nothing outside this file writes it. */
  protected get scroller(): HTMLElement | null {
    return this.scrollerElement;
  }

  connectedCallback(): void {
    /* connectedCallback fires again whenever the element is moved in the
       DOM, and attaching twice would leave two observers writing the same
       attributes. */
    if (this.region !== null) return;

    const scroller = this.querySelector<HTMLElement>("[data-blocks-scroller]");
    /* No scroller, no behaviour, no complaint: the served markup is a
       complete, reachable, named scroll region on its own, and the only
       thing lost is the removal of a stop that does nothing. Guards refuse
       this shape at build time where they can see it. */
    if (scroller === null) return;

    this.scrollerElement = scroller;
    const region = attachScrollRegion({
      root: this,
      scroller,
      hint: this.querySelector<HTMLElement>("[data-blocks-scroll-hint]"),
      measured: (state) => {
        this.measured(state);
      },
      detach: (element) => {
        this.detach(element);
      },
    });
    this.region = region;

    /* Subclass listeners go on BEFORE the first measurement, so anything
       they derive from it (a step button's disabled state) is right on the
       first paint rather than one frame late. */
    this.attach(scroller, region.signal);

    this.setAttribute("data-blocks-ready", "");
    region.update();
  }

  disconnectedCallback(): void {
    const region = this.region;
    if (region === null) return;
    this.region = null;
    this.scrollerElement = null;

    region.destroy();
    this.removeAttribute("data-blocks-ready");
  }

  /**
   * Hook: install listeners a subclass needs. Runs once per attach, with the
   * measured scroller and an `AbortSignal` that is aborted on teardown — so
   * a subclass that uses the signal for every listener needs no teardown code
   * of its own.
   *
   * Default: nothing. Named `attach` rather than `onAttach` so it cannot
   * collide with a DOM event-handler IDL attribute.
   */
  protected attach(_scroller: HTMLElement, _signal: AbortSignal): void {}

  /**
   * Hook: put back anything {@link attach} changed in the document that the
   * base class does not know about. Runs before the base restores its own
   * served attributes, so the scroller is still measurable here.
   */
  protected detach(_scroller: HTMLElement): void {}

  /**
   * Hook: react to a fresh measurement. Runs on every update — scroll,
   * resize, mutation, blur — BEFORE the promote/demote step returns early,
   * so a subclass that syncs pointer controls from `atStart`/`atEnd` sees
   * every change even when the tab stop's state did not move.
   */
  protected measured(_state: ScrollRegionState): void {}

  /** Re-measure and write. The machine's own triggers call this; a subclass
      may call it after doing something that changes the content's width. */
  protected update(): void {
    this.region?.update();
  }
}

export default BlocksScrollRegion;
