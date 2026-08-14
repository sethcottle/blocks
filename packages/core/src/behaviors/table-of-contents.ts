/*
  The behaviour behind <blocks-table-of-contents>: the section list for a long read, and the
  scrollspy that keeps one row of it marked as the reader moves.

  WHAT THE DOCUMENT ALREADY IS BEFORE THIS FILE LOADS. A <blocks-table-of-contents> is a
  <nav> with a name, holding an ordered list of real anchors pointing at real
  heading ids. Every one of them works: the browser scrolls to the section, the
  URL becomes copyable, Back undoes the jump. Nothing is hidden, nothing is
  inert, and no control is waiting for a script to mean something. This file
  ADDS three things and takes nothing away (conventions §1):

    1. the current-section marker (`aria-current="location"`, which the
       stylesheet also selects on, so the painted marker and the announced one
       are the same condition rather than two conditions that agree today),
    2. focus moving to the heading a link points at, rather than only the
       viewport (in `push` and `none` modes — `hash` mode hands that to the
       platform; see THE THREE HISTORY MODES below),
    3. a compact-mode courtesy: the disclosure variant's panel closes itself
       once the reader has chosen a section, and Escape closes it too.

  And it puts one thing BACK that intercepting the click took away: the
  platform's reveal of a collapsed target — a heading inside a tab panel
  (`hidden="until-found"`, DECISIONS 8) or inside a closed `<details>`. See
  revealAncestors(); it is the reason the modes below can intercept at all
  without the enhancement being worse than the anchor it replaced.

  THERE IS NO `aria-current` IN THE SERVED HTML, and that is correct rather
  than an oversight worth papering over: before this script runs there is no
  scroll position being tracked, so a served "you are here" mark would be a
  claim nothing has checked. The component doc says so in as many words, and
  the stylesheet has no rule that paints a marker any other attribute could
  produce.

  NO LIVE REGION, deliberately. A scrollspy fires on every scroll gesture, and
  a polite announcement per section boundary would talk over a reader who is
  simply reading. `aria-current` is a property of the row: it is there when the
  reader arrives at the row, and it interrupts nothing on the way.

  ---------------------------------------------------------------------------
  THE READING LINE, and why the observed region opens 100000px upwards.

  The reading line sits a quarter of the way down the viewport, and the
  observed region is everything above it: `100000px 0px -75% 0px`.

  That upward extension is load-bearing, not slack. IntersectionObserver only
  calls back when a threshold is crossed. Bound the region at the top of the
  viewport instead and a heading can go from above the viewport to below the
  reading line inside a single frame, read as "not intersecting" at both ends,
  and never produce a callback at all: pressing Home, clicking a back-to-top
  link, or one hard flick of a trackpad leaves the rail marking a section the
  reader has left. Verified as a live defect in a browser before this value was
  chosen (the source system this was ported from).

  Opened upwards, `isIntersecting` means exactly "this heading has reached the
  reading line", and every change of that fact is a crossing, at any scroll
  speed. 100000px is a hundred screens of content.

  The stylesheet's scroll-landing rule is the other half of this number: a
  heading scrolled to by a click must land ABOVE the reading line, or the row
  the reader just chose would refuse to mark itself. That is why
  --blocks-table-of-contents-scroll-margin has a documented ceiling of a quarter of the
  viewport (see table-of-contents.css).

  ---------------------------------------------------------------------------
  THE MONOTONIC RUN, which is the algorithm the whole component is for.

  A heading is "started" once it has reached the reading line, and it STAYS
  started while it is above it. That second half is the point: a heading
  scrolling out of the top of the window does not mean its section ended, it
  means its section is being read. Keying the current row off "is the heading
  on screen" is the usual version of this, and it goes blank the moment the
  heading it is watching leaves the viewport.

  Because heading tops increase down the document, the started flags are always
  a run of `true` followed by a run of `false`, and the last `true` is the
  section under the reading line.

  The winner is recomputed from every observed heading on each callback and
  applied once, rather than each record toggling its own row. Fast scrolling
  delivers several records in one callback and can deliver more than one for
  the same heading; taking them in order and then picking a single index is
  what makes two marked rows impossible rather than unlikely.

  ---------------------------------------------------------------------------
  THE END SENTINEL, the terminal case — and the three guards on it.

  A last section short enough that its heading never gets above the reading
  line before the document runs out of scroll would otherwise be permanently
  unreachable: the rail would strand the reader on the second-to-last row while
  they read the last one. Reproduced in a browser in the source system: with
  the content below the last section stripped out, that heading sat at 605px
  against a 225px reading line and nothing could move it.

  So a one-pixel marker at the very bottom of the reading region is observed,
  and seeing it can force the last row current. THREE guards decide whether it
  does, and the third one is the difference between a fallback and a lie:

    1. nothing is forced until some section has started,
    2. nothing is forced on a document that does not scroll, where every
       section is on screen anyway and picking the last would be arbitrary,
    3. nothing is forced unless the last heading genuinely CANNOT reach the
       reading line — which is the one situation the sentinel exists for.

  Guard 3 was found missing in review, and its absence was the worst defect
  this component can have. The sentinel sits at the bottom of the reading
  region and is observed against the viewport, so it starts intersecting the
  moment the end of the article scrolls into view — several sections before the
  reader gets there on any ordinary page. Measured on this component's own demo
  before the fix: with the reader on section one of four, the rail marked
  section four; clicking a row marked a different row than the one activated.
  The whole product here is a list that tells the truth about where the reader
  is, so a fallback for the terminal case that fires outside the terminal case
  is not a rough edge, it is the failure.

  "Cannot reach the reading line" is arithmetic, not a guess. A heading has
  started when its viewport top is above the reading line, i.e. when
  `top < 0.25 * innerHeight`; the furthest the document can travel is
  `scrollHeight - innerHeight`. So the last heading is reachable exactly when
  its document offset is under `maxScroll + 0.25 * innerHeight`, and the force
  is armed only when it is not. Recomputed on every end-callback and on resize
  (the document can grow, and both terms depend on the viewport), and only
  while the sentinel is actually in view, so it costs one rect read on the
  gestures that could change the answer and nothing on the rest.

  The kit adds one thing the source did not have: if the consumer has not
  placed a `[data-blocks-table-of-contents-end]` element, this file CREATES one — see
  resolveEnd() for where it puts it and the one layout it refuses to guess in —
  and removes it again on disconnect. A contract nobody remembers to honour is
  a feature nobody gets; the explicit element is still read first, for
  consumers who want the sentinel somewhere else (below a prev/next pair, above
  a comments section).

  ---------------------------------------------------------------------------
  THE THREE HISTORY MODES, and the platform fact behind them.

  `history.pushState` DOES NOT FIRE `hashchange`. Neither does it fire
  `popstate`. So a consumer whose own code listens for hash navigation — an
  SPA router, an analytics hook, a highlight-the-target script — hears nothing
  when a reader uses this component in the default mode. That is not a defect
  this file can fix from the inside; it is a fork in the API:

    push (default)  preventDefault, reveal any collapsed ancestor of the
                    target (revealAncestors, the platform's own two
                    algorithms), scroll (smooth unless the reader asked for
                    reduced motion, read live at the moment of the click),
                    focus the heading, then history.pushState. The URL stays
                    copyable and Back undoes the jump. No hashchange.
    hash            the runtime does not intercept the click AT ALL. The
                    anchor performs the platform's own fragment navigation:
                    it scrolls, focuses the target (which is focusable because
                    this file made it so), writes the history entry, and fires
                    hashchange for whoever is listening. The scroll is the
                    platform's, so it is instant unless the consuming document
                    sets `scroll-behavior` itself.
    none            preventDefault, reveal, scroll, focus, and no history write
                    at all, for embedded contexts where the URL belongs to
                    something else. The trade is stated in the doc: the link is
                    not copyable and Back does not undo the jump.

  `:target` follows the same fork, and it is the part consumers trip over,
  because a stale value is worse than an absent one: `pushState` does not run
  the platform's fragment-navigation steps, so the document's target element is
  not updated — and one left over from an earlier real fragment navigation
  stays matched while the URL says something else. In `hash` mode the platform
  updates it; in `none` mode nothing touches it. Anything keyed on `:target`
  (the kit's own annotated-image highlight, for one) therefore needs
  `history="hash"` to follow this component. Stated in the doc's history table
  too — it is API, not trivia.

  There is deliberately NO fourth mode that pushes state and then dispatches a
  synthetic HashChangeEvent. A synthesized platform event tells listeners the
  user agent did something it did not do, and the failure it produces — a
  router that trusts the event and then disagrees with the browser about
  history — is far worse than the documented absence.

  ---------------------------------------------------------------------------
  A CUSTOM ELEMENT, not a querySelectorAll loop at module scope, for the reason
  tabs.ts records at length (conventions §5): a view-transition router swaps the
  document body without re-running bundled modules, and connectedCallback fires
  on whatever the swap inserted, every time. The platform's upgrade machinery IS
  the re-init mechanism, so this file needs onPageLoad() from ./shared for
  nothing. Registration happens at import time, which means this module MUST be
  listed in core's package.json `sideEffects` (DECISIONS entry 9) or a bundler
  will drop the bare import and every TOC ships served-only, with no error
  anywhere.

  disconnectedCallback puts the document back exactly as it was served: the
  marker attributes come off, the heading stamps and tabindexes this file added
  come off (and only the ones it added), a created sentinel is removed, and
  every observer and listener is released. A router that moves a TOC therefore
  moves a served-complete one, which re-enhances cleanly on the other side.

  NO STRINGS OBJECT, and that is a verified property rather than an omission
  (conventions §6 asks that every hardcoded UI string be overridable; this file
  satisfies it by containing none). The only human-readable string in the whole
  component is the panel's label, which is served document text the skin
  renders from its `label` prop — and the row text is the document's own
  heading text. This file announces nothing, labels nothing, and rewrites
  nothing, so a translated document produces a translated component with no
  extra wiring.

  NO WINDOW REGISTRY, also verified rather than forgotten: this behaviour mints
  no ids, owns no document-level listeners, and keeps every piece of state on
  the element instance, so there is nothing a duplicate bundle could
  double-bind. The guarded define below means only one copy's class upgrades
  elements; the loser's copy simply never instantiates.
*/

import { prefersReducedMotion } from "./shared.ts";

/* The full component name, not `blocks-toc`. Conventions §5 names custom
   elements `blocks-<component>` and parts `<component>-<part>`, and this
   component is `table-of-contents` in its directory, its registry item and
   its doc; the other 25 components all spell themselves out. An abbreviation
   only one component uses is an exception the next one copies at random, so
   the element, every class, every `data-blocks-part` and every
   `--blocks-table-of-contents-*` token carry the whole name. It is long on
   purpose: a themer types it once. */
const TAG_NAME = "blocks-table-of-contents";

/* The link contract. `data-blocks-table-of-contents-target` rather than
   parsing the href: a link's `.hash` comes back percent-encoded, so a
   heading id with an accent or a CJK character would need a decode round
   trip to match the element it points at. The attribute is the id,
   verbatim. */
const LINK = "[data-blocks-table-of-contents-target]";
const TARGET_ATTR = "data-blocks-table-of-contents-target";

/* The scroll container the current row is revealed inside — the pinned rail's
   own <nav>, or the disclosure variant's panel body. Stamped by the skin;
   hand-written markup that omits it falls back to a walk up the ancestors. */
const SCROLLER = "[data-blocks-table-of-contents-scroll]";

/* The sentinel contract (see THE END SENTINEL above). */
const END = "[data-blocks-table-of-contents-end]";

/* Stamped on every heading this file spies on, so the stylesheet can give it
   scroll-margin. The rule belongs behind a runtime stamp rather than behind
   plain markup: the scroll margin exists to keep a landed heading above the
   READING LINE, and the reading line exists only while this script is
   running. Without it the platform's own fragment navigation lands the
   heading at the top of the viewport, which is the correct place when there
   is no scrollspy to satisfy. */
const HEADING_ATTR = "data-blocks-table-of-contents-heading";

/* The disclosure variant's compact panel. Optional: the rail variant has
   none, and every use below is guarded. */
const DISCLOSURE = ".blocks-table-of-contents__disclosure";

const READING_LINE = "100000px 0px -75% 0px";

/* The same reading line as a number, and it must stay the same number: the
   -75% bottom margin above leaves the top quarter of the viewport, so a
   heading has started when its top is above `0.25 * innerHeight`. The end
   sentinel's unreachable test (see THE END SENTINEL) is that inequality solved
   for the document's last scroll position, so the two spellings describe one
   line and are declared next to each other for the day it moves. */
const READING_LINE_FRACTION = 0.25;

/* How far resolveEnd() will descend looking for a box it can append a sentinel
   to without changing the page's height. A reading region nested deeper than
   this in gapped boxes is a layout this file should not be guessing at. */
const SENTINEL_DEPTH_LIMIT = 8;

/* Elements that render no children of their own, so a sentinel appended to one
   would generate no box and never intersect anything — the terminal case
   failing silently, which is the one way it must not fail. */
const NEVER_A_PARENT = new Set([
  "AUDIO",
  "BR",
  "CANVAS",
  "EMBED",
  "HR",
  "IFRAME",
  "IMG",
  "INPUT",
  "OBJECT",
  "PICTURE",
  "SELECT",
  "SVG",
  "TEXTAREA",
  "VIDEO",
]);

/** How a chosen section is written into session history. */
export type TableOfContentsHistoryMode = "push" | "hash" | "none";

const HISTORY_MODES: readonly TableOfContentsHistoryMode[] = ["push", "hash", "none"];

interface Spied {
  link: HTMLAnchorElement;
  heading: HTMLElement;
  /** True when THIS instance made the heading focusable, so disconnect
      restores only what it changed. A second TOC on the same page (or an
      author who already made the heading focusable) keeps its own answer. */
  ownsTabIndex: boolean;
  /** True when THIS instance stamped the heading for the scroll-margin rule. */
  ownsStamp: boolean;
}

/**
 * Reveal every collapsed ancestor of a heading, exactly as a real fragment
 * navigation would have.
 *
 * THE DEFECT THIS EXISTS FOR. In `push` and `none` mode the click handler
 * below replaces the anchor's fragment navigation with three hand-rolled
 * steps — `scrollIntoView`, `focus`, `pushState` — and NOT ONE of them runs a
 * platform reveal algorithm. `pushState` is explicitly not a navigation, so
 * neither the ancestor hidden-until-found revealing algorithm nor the ancestor
 * details revealing algorithm ever fires; `scrollIntoView` on a heading whose
 * ancestor is `content-visibility: hidden` has nowhere to go; and `focus()` on
 * skipped contents is a no-op. The panel stayed shut, the page did not move,
 * focus stayed on `<body>` — and the address bar claimed the reader was at a
 * section that was not on screen. The enhancement was strictly worse than the
 * served anchor, which is the one thing conventions §1 forbids
 * (`scroll-region.ts` states the same rule for its own direction).
 *
 * The kit GUARANTEES the collision rather than merely allowing it: DECISIONS 8
 * makes hidden tab panels `hidden="until-found"` on purpose, a disclosure is a
 * native `<details>`, and a table of contents is generated from an article's
 * own headings — so a TOC row into a tab panel is an ordinary editorial page,
 * not a corner case.
 *
 * WHY REVEAL RATHER THAN STOP INTERCEPTING. Handing the collapsed case back to
 * the platform (returning early, as `hash` mode does) would fix the reveal and
 * break the mode: the platform always writes a history entry, which `none` mode
 * exists to avoid, and always fires `hashchange`, which `push` mode documents
 * it does not — so one row in a list would navigate observably differently from
 * the row above it depending on where its heading happened to live, and a
 * consumer's `:target` rules would light up for some rows only. The modes stay
 * whole and uniform; the reveal is added back to the path that dropped it.
 *
 * Both algorithms are the platform's, restated:
 *
 * - **until-found**: fire `beforematch` at the element, then drop the
 *   attribute. Firing it first is what lets a widget bring its own state along
 *   — tabs' listener (`tabs.ts`) routes it through `select()`, so the tab row,
 *   the roving tabindex and the panel that was showing all follow, exactly as
 *   they do for find-in-page.
 * - **`<details>`**: set `open`. Skipped when the heading is inside the
 *   summary, which the spec skips too — the summary is already visible, so
 *   there is nothing to reveal.
 *
 * Outermost first, so an inner reveal happens inside a container that is
 * already laid out. Nothing is undone on disconnect: a revealed section stays
 * revealed, which is what find-in-page does and what the reader just asked for.
 */
function revealAncestors(target: HTMLElement): void {
  const untilFound = (node: Element): boolean =>
    (node.getAttribute("hidden") ?? "").toLowerCase() === "until-found";

  const collapsed: HTMLElement[] = [];

  let child: HTMLElement | null = null;
  let node: HTMLElement | null = target;
  while (node !== null) {
    const closedDetails =
      node.tagName === "DETAILS" &&
      !node.hasAttribute("open") &&
      /* The summary is the part of a closed <details> that IS shown, so a
         heading inside it needs no reveal — the spec's own carve-out. */
      (child === null || child.tagName !== "SUMMARY");

    if (untilFound(node) || closedDetails) collapsed.push(node);

    child = node;
    node = node.parentElement;
  }

  for (const element of collapsed.reverse()) {
    if (untilFound(element)) {
      /* Not cancelable, matching the platform: a widget listening for this is
         being told what is about to happen, not asked. */
      element.dispatchEvent(new Event("beforematch", { bubbles: true }));
      /* A listener that already lifted it (tabs' select() does) leaves this a
         no-op; markup with no listener at all still ends up revealed. */
      element.removeAttribute("hidden");
    }
    if (element.tagName === "DETAILS") element.setAttribute("open", "");
  }
}

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist, and
  `class X extends HTMLElement` throws at module-evaluation time — which would
  make this module unsafe to import from code that also runs server-side, a
  property every file in behaviors/ keeps (see ./shared). The stand-in base is
  never instantiated there: connectedCallback only exists in a browser, and the
  guarded define below never runs without `customElements`.
*/
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

export class BlocksTableOfContents extends BaseElement {
  private spied: Spied[] = [];
  private started: boolean[] = [];
  private headingObserver: IntersectionObserver | null = null;
  private endObserver: IntersectionObserver | null = null;
  private createdEnd: HTMLElement | null = null;
  /** The sentinel's own intersection state — the raw fact. */
  private endVisible = false;
  /** That fact AND the last section being unreachable (see THE END SENTINEL).
      Only this one is allowed to move a row. */
  private atEnd = false;
  private applied = -1;

  connectedCallback(): void {
    /* connectedCallback fires again if the element is ever moved in the DOM,
       and collecting twice would observe every heading a second time. The
       ready attribute is the re-entrancy gate as well as the attribute the
       stylesheet and consumers may key their own rules on. */
    if (this.hasAttribute("data-blocks-ready")) return;

    /* Delegated from the root rather than bound per link: the rows are the
       skin's markup, but a consumer may re-render the list (a filtered TOC, a
       framework island) and one listener on the element survives that. */
    this.addEventListener("click", this.handleClick);
    this.addEventListener("keydown", this.handleKeydown);

    /* The headings this spies on sit after it in the document. A module script
       is deferred by spec, so they are parsed by the time the element upgrades.
       The guard is for the day that stops being true — a hand-written inline
       script, a framework that injects the element early: spying on an empty
       list fails silently, which is the worst way for it to fail. */
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", this.collect, { once: true });
      return;
    }

    this.collect();
  }

  disconnectedCallback(): void {
    this.removeEventListener("click", this.handleClick);
    this.removeEventListener("keydown", this.handleKeydown);
    document.removeEventListener("DOMContentLoaded", this.collect);
    window.removeEventListener("resize", this.handleResize);

    this.headingObserver?.disconnect();
    this.headingObserver = null;
    this.endObserver?.disconnect();
    this.endObserver = null;

    /* Put the document back the way it was served. Every write this file made
       outside its own subtree is undone here, and only the writes it made:
       a heading that was already focusable stays focusable, and a stamp
       another TOC on the page owns stays stamped. */
    for (const item of this.spied) {
      item.link.removeAttribute("aria-current");
      if (item.ownsTabIndex) item.heading.removeAttribute("tabindex");
      if (item.ownsStamp) item.heading.removeAttribute(HEADING_ATTR);
    }

    this.createdEnd?.remove();
    this.createdEnd = null;

    this.spied = [];
    this.started = [];
    this.applied = -1;
    this.endVisible = false;
    this.atEnd = false;
    this.removeAttribute("data-blocks-ready");
  }

  /** The history mode, read live so a consumer can switch it on the element
      after render. An unrecognized value falls back to `push` with a console
      note rather than a broken widget — the same forgiving-parse rule the
      other behaviours use for attribute-carried options. */
  private get historyMode(): TableOfContentsHistoryMode {
    const raw = (this.getAttribute("history") ?? "").trim();
    if (raw === "") return "push";
    const found = HISTORY_MODES.find((mode) => mode === raw);
    if (found !== undefined) return found;
    console.warn(
      `[${TAG_NAME}] Ignoring history="${raw}". Expected "push" (default), "hash", or "none".`,
    );
    return "push";
  }

  private collect = (): void => {
    if (!this.isConnected) return;

    const links = Array.from(this.querySelectorAll<HTMLAnchorElement>(LINK));

    for (const link of links) {
      const slug = link.getAttribute(TARGET_ATTR);
      const heading = slug === null || slug === "" ? null : document.getElementById(slug);

      /* A link whose target has gone stops being spied on rather than
         throwing. The anchor is still in the document and still does whatever
         the browser makes of it. The note is the only channel this defect has:
         the build guards validate the heading DATA, but only the running page
         knows whether the pipeline actually wrote those ids. */
      if (!heading) {
        console.warn(
          `[${TAG_NAME}] No element with id "${slug ?? ""}" — the row pointing at it cannot be marked as current, and the link will not scroll anywhere. Check that the heading ids in the page match the slugs passed to the component.`,
        );
        continue;
      }

      /* What makes a click move FOCUS rather than only the viewport. A heading
         is not focusable on its own, so without this the keyboard stays
         wherever it was and the reader has lost their place. It is also what
         makes `hash` mode's platform navigation move focus: the HTML spec
         focuses a fragment target when the target is focusable, and this is
         what makes it so. tabindex="-1" keeps it out of the tab order. */
      const ownsTabIndex = !heading.hasAttribute("tabindex");
      if (ownsTabIndex) heading.tabIndex = -1;

      const ownsStamp = !heading.hasAttribute(HEADING_ATTR);
      if (ownsStamp) heading.setAttribute(HEADING_ATTR, "");

      this.spied.push({ link, heading, ownsTabIndex, ownsStamp });
    }

    if (this.spied.length === 0) return;
    this.started = this.spied.map(() => false);

    this.watchHeadings();
    this.watchEnd();

    /* Last, and only after every observer is attached: the attribute means
       "the behaviour behind this element is provably running" (conventions
       §1.2). Consumers key their own enhancement-only rules on it. */
    this.setAttribute("data-blocks-ready", "");
  };

  private watchHeadings(): void {
    this.headingObserver = new IntersectionObserver(
      (records) => {
        for (const record of records) {
          const index = this.spied.findIndex((item) => item.heading === record.target);
          if (index === -1) continue;
          this.started[index] = record.isIntersecting;
        }

        /* Free of charge while the reader is anywhere but the end of the
           article (refreshAtEnd measures nothing unless the sentinel is in
           view), and it closes the one staleness window resize cannot: a
           document that GROWS after attach — a lazily loaded image, a late
           webfont — can make a previously unreachable last heading reachable
           without either observer reporting a crossing. */
        this.refreshAtEnd();
        this.apply();
      },
      { rootMargin: READING_LINE },
    );

    for (const { heading } of this.spied) this.headingObserver.observe(heading);
  }

  private watchEnd(): void {
    const end = this.resolveEnd();
    if (!end) return;

    /* Observed against the plain viewport, deliberately: the reading line
       margin the headings use would put the sentinel out of reach in exactly
       the case it exists for — a sentinel below an unreachable heading is
       itself unreachable. Seeing it is therefore the raw fact "the end of the
       article is on screen", and refreshAtEnd() is what decides whether that
       fact is allowed to mean anything. */
    this.endObserver = new IntersectionObserver((records) => {
      for (const record of records) this.endVisible = record.isIntersecting;
      this.refreshAtEnd();
    });

    this.endObserver.observe(end);

    /* Both terms of the unreachable test are viewport-dependent, and an
       IntersectionObserver reports crossings rather than resizes: a window the
       reader drags taller while the sentinel stays in view changes the answer
       without producing a callback. Passive, and it does no geometry at all
       unless the sentinel is currently visible. */
    window.addEventListener("resize", this.handleResize, { passive: true });
  }

  private handleResize = (): void => {
    this.refreshAtEnd();
  };

  /**
   * Whether the end sentinel is currently allowed to force the last row.
   *
   * Guard 3 of THE END SENTINEL, and the reason it is a separate step rather
   * than part of the observer callback: the sentinel's visibility and the
   * question it is being asked to answer are two different facts, and only the
   * conjunction may move a marker.
   */
  private refreshAtEnd(): void {
    const next = this.endVisible && this.lastSectionUnreachable();
    if (next === this.atEnd) return;
    this.atEnd = next;
    this.apply();
  }

  /**
   * Can the last heading ever reach the reading line?
   *
   * A heading has started when its viewport top is above
   * `READING_LINE_FRACTION * innerHeight`, and the furthest the document can
   * travel is `scrollHeight - innerHeight`. So the last heading is reachable
   * exactly when its document offset is below the sum of those two, and this
   * returns true only when it is not — the short-last-section case the
   * sentinel was added for, and nothing else.
   *
   * A document that does not scroll answers false before any measuring: there
   * every section is on screen and picking the last would be arbitrary.
   */
  private lastSectionUnreachable(): boolean {
    const last = this.spied[this.spied.length - 1];
    if (last === undefined) return false;

    const viewport = window.innerHeight;
    const maxScroll = document.documentElement.scrollHeight - viewport;
    if (maxScroll <= 0) return false;

    const headingTop = last.heading.getBoundingClientRect().top + window.scrollY;
    return headingTop > maxScroll + viewport * READING_LINE_FRACTION;
  }

  /**
   * The consumer's sentinel if there is one, otherwise one appended to the
   * deepest element that contains every spied heading (see THE END SENTINEL).
   *
   * "The consumer's" means the first one that FOLLOWS this list's last
   * heading, not the first one in the document, and that qualification is load
   * bearing on a page with two contents lists: a plain document-wide query
   * hands the second list the first article's sentinel, which sits above its
   * own content, and the last row would go current the moment the reader left
   * the article before it. Document position is the only test that tells the
   * two apart — and it still accepts a sentinel placed OUTSIDE the heading
   * region, which is where the source system put it (below the prev/next
   * pair, with the footer still to come).
   *
   * One pixel rather than zero because a zero-area target is an argued corner
   * of the IntersectionObserver spec; the stylesheet hands that pixel straight
   * back with a negative margin, so the page is exactly as tall as it was —
   * IN NORMAL FLOW. See sentinelParent() for the layout where that is not the
   * whole story.
   */
  private resolveEnd(): HTMLElement | null {
    const first = this.spied[0];
    const last = this.spied[this.spied.length - 1];
    if (first === undefined || last === undefined) return null;

    for (const candidate of document.querySelectorAll<HTMLElement>(END)) {
      const position = last.heading.compareDocumentPosition(candidate);
      if (position & Node.DOCUMENT_POSITION_FOLLOWING) return candidate;
    }

    let region: HTMLElement | null = first.heading.parentElement;
    for (const { heading } of this.spied) {
      while (region !== null && !region.contains(heading)) region = region.parentElement;
      if (region === null) return null;
    }
    if (region === null) return null;

    const parent = this.sentinelParent(region);
    if (parent === null) {
      console.warn(
        `[${TAG_NAME}] No end marker: this reading region lays its children out with a gap (flex or grid), where an appended marker would add one whole gap of height the moment the script ran. Place your own <div data-blocks-table-of-contents-end></div> at the end of the reading region — it costs no layout at all, and it is also how you choose where "the article is behind you" becomes true.`,
      );
      return null;
    }

    const end = document.createElement("div");
    end.setAttribute("data-blocks-table-of-contents-end", "");
    /* Nothing to announce and nothing to read: it exists to be intersected. */
    end.setAttribute("aria-hidden", "true");
    parent.append(end);
    this.createdEnd = end;
    return end;
  }

  /**
   * A box the created sentinel can be appended to WITHOUT changing the page's
   * height, or null when there is not one.
   *
   * The stylesheet gives the sentinel one pixel and takes it straight back
   * with a negative margin, and in normal flow that is the end of it. In a
   * flex or grid reading column it is not: an appended child is a new flex
   * item or a new grid track, and the container's own `row-gap` goes in ahead
   * of it — a gap that belongs to the CONTAINER, so no margin on the box can
   * cancel it. Measured in review on a flex column with `row-gap: 24px`: the
   * article grew by exactly 24px when the script ran, which is a layout shift
   * that appears only for readers who have JavaScript, in a layout that is
   * entirely ordinary.
   *
   * So the walk descends into last children until it reaches a box that adds
   * no gap — the end of the last paragraph is the end of the reading region to
   * within a line box, and a block container appends for free. When no such
   * box exists the answer is nothing, with a note naming the explicit
   * `[data-blocks-table-of-contents-end]` contract: a missing fallback the console explains
   * is better than a silent shift or a sentinel that can never intersect.
   */
  private sentinelParent(region: HTMLElement): HTMLElement | null {
    let node: HTMLElement | null = region;

    for (let depth = 0; node !== null && depth < SENTINEL_DEPTH_LIMIT; depth += 1) {
      const styles = getComputedStyle(node);

      /* A box that renders nothing renders no sentinel either. */
      if (styles.display === "none" || styles.display === "contents") return null;

      const gapped =
        (styles.display.includes("flex") || styles.display.includes("grid")) &&
        Number.parseFloat(styles.rowGap) > 0;
      if (!gapped) return node;

      const child: Element | null = node.lastElementChild;
      node = child instanceof HTMLElement && !NEVER_A_PARENT.has(child.tagName) ? child : null;
    }

    return null;
  }

  private apply(): void {
    let current = -1;
    for (let index = 0; index < this.started.length; index += 1) {
      if (this.started[index]) current = index;
    }

    /* The terminal case, and only the terminal case: `atEnd` is already the
       conjunction of "the end of the article is on screen" and "the last
       heading can never reach the reading line" (refreshAtEnd), and this adds
       the third guard — nothing is forced before some section has started, so
       a reader at the top of a short document is never told they are at the
       bottom of it. */
    if (this.atEnd && current >= 0) current = this.spied.length - 1;
    if (current === this.applied) return;
    this.applied = current;

    this.spied.forEach(({ link }, index) => {
      /* "location" rather than "page": these point inside the document being
         read, not at another page. The stylesheet selects on this attribute
         too, so the marker cannot be painted on a row the screen reader is not
         announcing. */
      if (index === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });

    const currentItem = current >= 0 ? this.spied[current] : undefined;
    if (currentItem !== undefined) this.reveal(currentItem.link);
  }

  /**
   * Keep the current row inside its own scroll container.
   *
   * Only when the panel is scrolling itself: `scrollIntoView` would walk up to
   * the document and yank the page out from under a reader who is scrolling
   * it. The container is asked to scroll BY a delta rather than TO a position,
   * so nothing here depends on the row's offset arithmetic staying in step
   * with padding.
   *
   * Smooth unless the reader asked for reduced motion, read live at the moment
   * of scrolling and never cached (conventions §3). This is the one place the
   * kit's motion contract cannot be expressed as a token: `scroll-behavior`
   * takes no duration, so the token layer's central collapse has nothing to
   * collapse — the live matchMedia read is the sanctioned equivalent, and it
   * removes the travel exactly the way a zeroed duration would.
   */
  private reveal(link: HTMLElement): void {
    const panel = this.scroller(link);
    if (!panel || panel.scrollHeight <= panel.clientHeight) return;

    const box = panel.getBoundingClientRect();
    const row = link.getBoundingClientRect();

    let delta = 0;
    if (row.top < box.top) delta = row.top - box.top;
    else if (row.bottom > box.bottom) delta = row.bottom - box.bottom;
    if (delta === 0) return;

    panel.scrollBy({ top: delta, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  /** The stamped scroll container, or the nearest scrollable ancestor inside
      this element for hand-written markup that omitted the stamp. */
  private scroller(link: HTMLElement): HTMLElement | null {
    const stamped = this.querySelector<HTMLElement>(SCROLLER);
    if (stamped) return stamped;

    let node: HTMLElement | null = link.parentElement;
    while (node !== null && this.contains(node)) {
      if (node.scrollHeight > node.clientHeight) return node;
      node = node.parentElement;
    }
    return null;
  }

  private handleClick = (event: MouseEvent): void => {
    if (event.defaultPrevented || event.button !== 0) return;
    /* A modified click is asking for a new tab, a new window, or a download.
       Leave it alone: taking it over would subtract from a control that
       already worked. */
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target;
    if (!(target instanceof Element)) return;

    const link = target.closest<HTMLAnchorElement>(LINK);
    if (!link || !this.contains(link)) return;

    const slug = link.getAttribute(TARGET_ATTR);
    const heading = slug === null || slug === "" ? null : document.getElementById(slug);
    if (!heading) return;

    /* The compact panel has done its job the moment a section is chosen, and
       it is a sticky overlay: leaving it open would land the reader on their
       heading with the list still covering the top of the viewport. Closed
       BEFORE the scroll, so the scroll measures the page it will land in.
       Without this script the panel simply stays open and the reader closes it
       themselves — the summary is the platform's, not ours. */
    this.closePanel();

    if (this.historyMode === "hash") {
      /* Nothing to do: the anchor's own fragment navigation scrolls, focuses
         the heading (focusable because collect() made it so), writes the
         history entry, and fires the `hashchange` this mode exists for. */
      return;
    }

    event.preventDefault();

    /* BEFORE anything is measured. The three steps below replace a fragment
       navigation, and a fragment navigation reveals its target first — see
       revealAncestors() for the two algorithms this stands in for and why
       skipping them made the row a dead link. */
    revealAncestors(heading);

    /* Read live rather than cached: a reader who flips the setting mid-session
       should be honoured without a reload (conventions §3). */
    const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
    heading.scrollIntoView({ behavior, block: "start" });

    /* preventScroll so this does not fight the scroll it was paired with.
       Focus is the half of "follow this link" that a keyboard reader needs and
       that scrolling alone does not give them. */
    heading.focus({ preventScroll: true });

    if (this.historyMode === "push") {
      /* The address bar has to keep up: without this the link is not copyable
         and Back does not undo the jump, which is what the default behaviour
         being replaced was providing. This fires neither `hashchange` nor
         `popstate` — see THE THREE HISTORY MODES. */
      history.pushState(null, "", link.getAttribute("href") ?? `#${slug}`);
    }
  };

  private handleKeydown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || event.defaultPrevented) return;

    const panel = this.querySelector<HTMLDetailsElement>(DISCLOSURE);
    if (!panel?.open) return;

    /* Focus is walked out BEFORE the panel closes, never after: closing a
       container that holds document.activeElement drops the keyboard to
       <body>, and the reader who pressed Escape would lose the page (the
       narration player's own hardening, DECISIONS entry 11). The summary is
       both the thing that reopens the panel and the row the reader was
       operating, so it is where focus belongs. */
    if (this.contains(document.activeElement)) {
      const summary = panel.querySelector<HTMLElement>("summary");
      summary?.focus({ preventScroll: true });
    }

    panel.open = false;
    /* Handled, so a page-level Escape handler does not also act on it. */
    event.preventDefault();
  };

  /** Close the disclosure variant's panel, if this TOC has one and it is open.
      A no-op for the rail variant, which has nothing to close. */
  private closePanel(): void {
    const panel = this.querySelector<HTMLDetailsElement>(DISCLOSURE);
    if (panel?.open) panel.open = false;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-table-of-contents": BlocksTableOfContents;
  }
}

/*
  Guarded, because a page template's import and a component's own <script> can
  both pull this module into one page — and duplicate bundles can each carry a
  copy — while customElements.define throws on a second registration of the
  same name. First registrant wins. Off the DOM there is no customElements and
  nothing to define.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksTableOfContents);
  }
}

export default BlocksTableOfContents;
