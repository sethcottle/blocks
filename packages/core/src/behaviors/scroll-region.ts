/*
  The kit's ONE horizontal-scroll-region implementation: the measurement, the
  arithmetic, and the promote/demote of a scroll container's tab stop and its
  accessible name.

  WHY THIS FILE EXISTS AS A FILE. Three components in the kit put content in a
  native scroll container and then have to answer the same two questions about
  it — is there anything to scroll right now, and if not, should this still be
  a tab stop. prose (tables, code fences) answered them first;
  product-shelf answers them identically. Two copies of scroll arithmetic in
  one kit drift, and when they drift the one that is wrong is invisible: an
  off-by-one in a fractional-device-pixel comparison shows up as an edge fade
  painted over a scroller with nothing left to reveal, months later, in one
  component. So the arithmetic and the state machine live here once and the
  components subclass, exactly as carousel.ts and prose.ts already share the
  rules recorded in their headers.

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
  chose to hide is the one direction conventions §1 forbids. A NAME span is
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
  re-inserts passes back through served-complete.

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

import { prefersReducedMotion } from "./shared";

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

/** Everything teardown needs, and the served state it has to put back. */
interface Attached {
  scroller: HTMLElement;
  /** The operating-hint span, when the markup served one. */
  hint: HTMLElement | null;
  /** Whether the hint shipped hidden, so teardown restores the document's
      own answer rather than this file's. */
  servedHintHidden: boolean;
  /** The toggled attributes that were present in the served HTML, with their
      served values. Only these are ever re-applied: the behaviour restores
      the document, it does not invent one. */
  served: Map<string, string>;
  /** The served `tabindex`, or null when the markup shipped without one —
      the hand-written case, where a stop is minted while the content
      overflows and removed again with everything else. */
  servedTabIndex: string | null;
  /** Whether the stop and its naming are currently applied, so a scroll
      event that changes nothing writes nothing. `null` until the first
      measurement, which always writes: the served state may or may not
      already be the right one. */
  promoted: boolean | null;
  aborter: AbortController;
  resizeObserver: ResizeObserver;
  contentObserver: MutationObserver;
}

/**
 * The shared implementation. Not registered under a tag name of its own;
 * subclasses in prose.ts and product-shelf.ts are what documents contain.
 */
export class BlocksScrollRegion extends BaseElement {
  private attached: Attached | null = null;

  /** The measured scroll container, or null while detached. Subclasses read
      it in their own listeners; nothing outside this file writes it. */
  protected get scroller(): HTMLElement | null {
    return this.attached?.scroller ?? null;
  }

  connectedCallback(): void {
    /* connectedCallback fires again whenever the element is moved in the
       DOM, and attaching twice would leave two observers writing the same
       attributes. */
    if (this.attached !== null) return;

    const scroller = this.querySelector<HTMLElement>("[data-blocks-scroller]");
    /* No scroller, no behaviour, no complaint: the served markup is a
       complete, reachable, named scroll region on its own, and the only
       thing lost is the removal of a stop that does nothing. Guards refuse
       this shape at build time where they can see it. */
    if (scroller === null) return;

    const served = new Map<string, string>();
    for (const attribute of TOGGLED_ATTRIBUTES) {
      const value = scroller.getAttribute(attribute);
      if (value !== null) served.set(attribute, value);
    }

    const aborter = new AbortController();
    const { signal } = aborter;
    const update = (): void => {
      this.update();
    };

    /* Scroll position decides the two edge attributes, not the tab stop, so
       this listener is passive: it never calls preventDefault and must not
       delay the scroll it is reporting on. */
    scroller.addEventListener("scroll", update, { passive: true, signal });

    /* The deferred demotion — see the header. `blur` does not bubble, so it
       is bound on the scroller itself. */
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
      first child is a text node, and — for the shelf — a card list a
      client-side filter shortens.

      Attributes are deliberately NOT observed: `update` writes attributes on
      this very scroller, and observing them would feed its own writes back
      into itself. childList/characterData records are batched per microtask,
      so a highlighter that rewrites a whole block re-measures once.
    */
    const contentObserver = new MutationObserver(update);
    contentObserver.observe(scroller, { childList: true, subtree: true, characterData: true });

    const hint = this.querySelector<HTMLElement>("[data-blocks-scroll-hint]");

    this.attached = {
      scroller,
      hint,
      servedHintHidden: hint?.hasAttribute("hidden") === true,
      served,
      servedTabIndex: scroller.getAttribute("tabindex"),
      promoted: null,
      aborter,
      resizeObserver,
      contentObserver,
    };

    /* Subclass listeners go on BEFORE the first measurement, so anything
       they derive from it (a step button's disabled state) is right on the
       first paint rather than one frame late. */
    this.attach(scroller, signal);

    this.setAttribute("data-blocks-ready", "");
    this.update();

    /*
      A webfont swap changes how wide the content is without changing any
      observed box — the classic way a code block silently gains or loses
      its overflow after the observers have already reported. One extra
      measurement when the document's fonts settle costs nothing and cannot
      fire against a torn-down element: the attached check runs inside the
      callback.
    */
    if (typeof document !== "undefined" && document.fonts !== undefined) {
      void document.fonts.ready.then(() => {
        this.update();
      });
    }
  }

  disconnectedCallback(): void {
    const attached = this.attached;
    if (attached === null) return;
    this.attached = null;

    attached.aborter.abort();
    attached.resizeObserver.disconnect();
    attached.contentObserver.disconnect();

    /* Subclasses put their own served state back first, while the scroller
       is still in hand. */
    this.detach(attached.scroller);

    /* The full inverse: every served attribute back on, every attribute this
       file minted off, so the element leaves in the state the document
       shipped it in and re-enhances cleanly if a router puts it back. */
    for (const [attribute, value] of attached.served) {
      attached.scroller.setAttribute(attribute, value);
    }
    if (attached.servedTabIndex === null) {
      attached.scroller.removeAttribute("tabindex");
    } else {
      attached.scroller.setAttribute("tabindex", attached.servedTabIndex);
    }
    /* Including the hint's own visibility: the served document decides
       whether its operating instructions are readable, not this file. */
    attached.hint?.toggleAttribute("hidden", attached.servedHintHidden);

    this.removeAttribute("data-blocks-ready");
    this.removeAttribute("data-scrollable");
    this.removeAttribute("data-overflow-start");
    this.removeAttribute("data-overflow-end");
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

  /**
   * The single writer of every state this behaviour owns.
   *
   * One pixel of slack at each comparison (see {@link overflowState}), and
   * `Math.abs` on `scrollLeft` for RTL. Both facts are the carousel's, kept
   * identical on purpose: two scroll-arithmetic implementations in one kit
   * drift — which is why there is now one.
   */
  protected update(): void {
    const attached = this.attached;
    if (attached === null) return;

    const { scroller } = attached;
    const state = overflowState(scroller);

    /* Theming hooks on the root, documented as public API: a consumer that
       wants an edge fade or a "scroll for more" cue has the state without
       writing any script of their own. They exist only while this behaviour
       is attached, which is what makes anything hung off them
       ready-gated by construction (conventions §1.2). */
    this.toggleAttribute("data-scrollable", state.scrollable);
    this.toggleAttribute("data-overflow-start", state.scrollable && !state.atStart);
    this.toggleAttribute("data-overflow-end", state.scrollable && !state.atEnd);

    this.measured(state);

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
      if (attached.promoted === true) return;
      attached.promoted = true;

      for (const [attribute, value] of attached.served) {
        scroller.setAttribute(attribute, value);
      }
      /* The served value wins where there is one; "0" is minted only for
         hand-written markup that shipped no stop at all, and only while the
         content genuinely overflows — a repair of the 2.1.1 failure, not an
         invention. */
      scroller.setAttribute("tabindex", attached.servedTabIndex ?? "0");
      /*
        The instructions are true again, so they are readable again — unless
        the document served them hidden, in which case they stay that way.
        This file SUBTRACTS (see the header): un-hiding a hint the markup
        deliberately shipped behind `[hidden]` would be enhancement revealing
        content, the one direction conventions §1 forbids, and it would do it
        on the very first update after attach. `servedHintHidden` is the
        document's own answer, and it is the answer in both directions —
        teardown restores it too.
      */
      if (!attached.servedHintHidden) attached.hint?.removeAttribute("hidden");
      return;
    }

    /* Nothing to scroll. The stop, the group, the description, and the
       sentence describing how to drive it go together — but never out from
       under the reader standing on them. */
    if (document.activeElement === scroller) return;
    if (attached.promoted === false) return;
    attached.promoted = false;

    const hintId = attached.hint?.id ?? "";
    for (const [attribute, value] of attached.served) {
      /*
        `aria-describedby` is the one attribute this file does not
        necessarily own outright: the skin appends the hint's id to a
        description the pipeline may already have written on the same
        element. Removing the whole list would delete that description on
        every block that happens to fit. Subtract the hint's id; keep the
        rest; remove the attribute only when nothing else was in it.
      */
      if (attribute === "aria-describedby" && hintId !== "") {
        const kept = value.split(/\s+/).filter((id) => id !== "" && id !== hintId);
        if (kept.length > 0) {
          scroller.setAttribute(attribute, kept.join(" "));
          continue;
        }
      }
      scroller.removeAttribute(attribute);
    }
    scroller.removeAttribute("tabindex");
    attached.hint?.setAttribute("hidden", "");
  }
}

export default BlocksScrollRegion;
