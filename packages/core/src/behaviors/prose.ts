/*
  The behaviour behind <blocks-prose-table> and <blocks-prose-pre>: the two
  horizontal scrollers the prose hardening bundle installs around content a
  markdown pipeline emits at whatever width it likes.

  WHAT THIS FILE DOES IS SUBTRACT, and that inversion is the whole design.

  A scroll container that only a pointer can reach fails WCAG 2.1.1: Chromium
  makes overflowing scrollers focusable on its own, Firefox and Safari
  historically do not, so a wide table or a long code line becomes content a
  keyboard reader cannot get to. The fix is a tab stop on the scroller. The
  cost of the fix is that EVERY table and EVERY code block becomes a tab stop,
  including the narrow ones that have nothing to scroll — keyboard noise in
  the middle of an article, and the audit's complaint about the source
  components this port comes from.

  A build cannot tell the two apart. Whether a table overflows is a fact about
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
  document did.

  THE NAME, THE STOP, AND THE OPERATING INSTRUCTIONS TRAVEL TOGETHER.
  `role="group"` plus an `aria-labelledby` pointing at the table's own
  <caption> (or the code block's hidden name), plus an `aria-describedby`
  pointing at the operating hint, are applied and removed in exactly the same
  step as `tabindex`. A group that explains a tab stop that does not exist is
  noise announced in front of the real content; a tab stop with no name is the
  defect the group exists to fix. Neither state is representable here because
  one function writes all four attributes.

  The hint ELEMENT moves with them, and that is not the same statement.
  Dropping `aria-describedby` unhooks the hint from the region, but the hint
  is visually hidden document text — present in the accessibility tree by
  design, which is the whole reason the kit prefers hidden spans to
  `aria-label` — so a reader browsing linearly would still meet "Scrolls
  sideways. While it is focused, the arrow keys scroll it." in front of a
  table that does neither. That is the exact noise the lockstep exists to
  prevent, in the one channel an attribute toggle does not reach, and it is a
  FALSE statement rather than a redundant one. So demotion also puts the hint
  span behind `[hidden]` (restated at class specificity in both stylesheets,
  conventions §1.3) and promotion takes it back out. The code block's NAME
  span is deliberately NOT toggled: "Rust code" is true of that block whether
  or not it scrolls.

  ONLY WHAT THE KIT CONTRIBUTED IS REMOVED. A pipeline may have described the
  <pre> itself (a line-numbers note, a diff legend); the skin appends the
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
  carousel filmstrip (DECISIONS.md entries 11 and 14), applied to the third
  place in the kit where an element can be taken out from under focus.

  NO STRINGS OBJECT, and that is a verified property rather than an omission
  (conventions §6). Every word this behaviour is involved with is served
  document text written by the skin — the caption, the code block's name, the
  operating hint — and this file only toggles REFERENCES to elements that are
  already in the document. There is nothing here for a translator to
  override, and markup that never served a hint simply has no description
  rather than an English one appearing from a bundle. Same shape as
  <blocks-tabs> (DECISIONS.md entry 8).

  NO WINDOW REGISTRY AND NO DOCUMENT LISTENERS, also verified rather than
  overlooked: this behaviour mints no ids (the skin serves every id it
  references), installs nothing on `document`, and holds no module state, so
  two copies of core on one page have nothing to double-bind.

  A CUSTOM ELEMENT, not a querySelectorAll loop at module scope — the same
  argument as every other behaviour here: a view-transition router swaps the
  body, a module runs once per document, and connectedCallback is the only
  re-init mechanism that cannot be forgotten. disconnectedCallback restores
  the served attributes wholesale, so an element a router lifts out and
  re-inserts passes back through served-complete.

  TWO TAG NAMES, ONE CLASS. The measurement and the toggle are identical for
  a table wrapper and a <pre>; only the CSS and the surrounding markup
  differ. Registering one class under two names would throw, so there are two
  one-line subclasses. Two names rather than one shared <blocks-prose-scroll>
  because conventions §5 names custom elements after components, and the
  registry ships prose-table and prose-pre as components a themer selects and
  a reader debugs by name.

  THE CONTRACT WITH THE MARKUP IS TWO ATTRIBUTES, both explicit marks rather
  than guesses (a ".blocks-prose-table__scroll, pre" selector would silently
  pick the wrong box the first time a consumer restructured their markup):

  - `data-blocks-scroller` — the descendant that is measured and toggled. An
    element with no such descendant is left exactly as served.
  - `data-blocks-scroll-hint` — the operating-hint span, which is toggled
    with it. Markup that carries no such element simply has no hint to hide,
    and everything else behaves identically.
*/

const TAG_TABLE = "blocks-prose-table";
const TAG_PRE = "blocks-prose-pre";

/**
 * The attributes that are applied and removed in lockstep with the tab stop.
 *
 * `aria-label` is in the list although the kit's skins never emit one (names
 * are document text, conventions §5): hand-written and pipeline-generated
 * markup does emit it, and a name left behind on a demoted scroller would
 * announce a group that is no longer there.
 */
const TOGGLED_ATTRIBUTES = ["role", "aria-labelledby", "aria-describedby", "aria-label"] as const;

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist and
  `class X extends HTMLElement` throws at module-evaluation time, which would
  make this module unsafe to import from code that also runs server-side — a
  property every file in behaviors/ keeps (see ./shared). The stand-in base is
  never instantiated there: connectedCallback only exists in a browser, and
  the guarded defines below never run without customElements.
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
 * {@link BlocksProseTable} and {@link BlocksProsePre} are what the document
 * contains.
 */
export class BlocksProseScroll extends BaseElement {
  private attached: Attached | null = null;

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
      component's name on it. ResizeObserver reports boxes, and per its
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
      first child is a text node.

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
   * The single writer of every state this behaviour owns.
   *
   * One pixel of slack at each comparison: fractional scroll positions and
   * fractional layout widths are normal at fractional device pixel ratios,
   * and an exact comparison leaves a scroller claiming it has somewhere left
   * to go when it does not. `Math.abs` on `scrollLeft` is the RTL
   * accommodation — in a right-to-left scroller the range runs from 0 to
   * negative `room`, so the absolute value is the distance from the inline
   * start in both directions. (Both facts are the carousel's, kept identical
   * on purpose: two scroll-arithmetic implementations in one kit drift.)
   */
  private update(): void {
    const attached = this.attached;
    if (attached === null) return;

    const { scroller } = attached;
    const room = scroller.scrollWidth - scroller.clientWidth;
    const scrollable = room > 1;
    const fromStart = Math.abs(scroller.scrollLeft);

    /* Theming hooks on the root, documented as public API: a consumer that
       wants an edge fade or a "scroll for more" cue has the state without
       writing any script of their own. They exist only while this behaviour
       is attached, which is what makes anything hung off them
       ready-gated by construction (conventions §1.2). */
    this.toggleAttribute("data-scrollable", scrollable);
    this.toggleAttribute("data-overflow-start", scrollable && fromStart > 1);
    this.toggleAttribute("data-overflow-end", scrollable && fromStart < room - 1);

    /*
      Every write below is guarded on a state CHANGE, which matters because
      this function runs on every scroll event: `toggleAttribute` above is
      already a no-op when the attribute is where it should be, but
      `setAttribute` is not — it mutates, and a mutation per scroll frame
      means a MutationObserver storm (not this file's, which watches children
      and not attributes, but every one a consumer or an extension installed)
      and an accessibility-tree recalculation for a region whose semantics
      did not change. Reading
      layout in a scroll handler that writes nothing is also cheap, because
      nothing has invalidated it.
    */
    if (scrollable) {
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
      /* The instructions are true again, so they are readable again. */
      attached.hint?.removeAttribute("hidden");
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

/** The wrapper around a prose table: `<blocks-prose-table>`. */
export class BlocksProseTable extends BlocksProseScroll {}

/** The wrapper around a prose code block: `<blocks-prose-pre>`. */
export class BlocksProsePre extends BlocksProseScroll {}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-prose-table": BlocksProseTable;
    "blocks-prose-pre": BlocksProsePre;
  }
}

/*
  Guarded, because a component's <script> and a page template's runtime
  import can both pull this module into one page — and duplicate bundles can
  each carry a copy — while customElements.define throws on a second
  registration of the same name. First registrant wins. Off the DOM there is
  no customElements and nothing to define.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_TABLE)) customElements.define(TAG_TABLE, BlocksProseTable);
  if (!customElements.get(TAG_PRE)) customElements.define(TAG_PRE, BlocksProsePre);
}

export default BlocksProseScroll;
