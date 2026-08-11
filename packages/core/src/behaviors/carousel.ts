/*
  The behaviour behind <blocks-carousel>: a set of related images, one shown
  large, chosen from a strip of thumbnails, a row of dots, or ridden directly
  as a filmstrip.

  IT NEVER ADVANCES ON ITS OWN, and that is kit policy on DECISIONS-level
  footing rather than a preference of this file. There is no timer here, no
  pause-on-hover, and no "resume" control, because those exist to mitigate a
  problem that is only created by starting the timer. Auto-advancing content
  is a WCAG 2.2.2 obligation the moment it exists, it moves the thing a
  reader is looking at while they are looking at it, and inside an article it
  is the only element that does. The reader moves this or it does not move.
  There is also NO WHEEL LISTENER, and there must never be one: a strip that
  captures the wheel to scroll itself sideways is a page the reader cannot
  scroll past.

  THE SERVED DOCUMENT IS COMPLETE WITHOUT THIS FILE (conventions §1): every
  image, in order, as a plain vertical figure list with its captions — the
  same markup a run of figures would be. The controls block renders with the
  `hidden` attribute, and `role="tabpanel"` is deliberately NOT in the served
  HTML: an orphan tab panel, with no tablist on the page because the picker
  is still hidden, announces "tab panel" and leaves the reader looking for
  tabs that do not exist. This file adds the role at the same moment it adds
  the thing the role refers to. Every bail-out below leaves the figure list
  exactly as served, which is why strictness is affordable: refusing to
  upgrade costs a picker, upgrading anyway would cost an unnamed control.

  SEMANTICS OF THE PICKER VARIANTS: A TABLIST, WITH MANUAL ACTIVATION.

  The choice is between `role="tablist"` over the thumbnails (or dots) and a
  plain group of buttons, and it comes down to two things a group cannot do.

  1. TAB STOPS. A tablist has roving tabindex: exactly one thumbnail is in
     the tab order and the arrow keys move between them. Twenty images in a
     group of buttons is twenty tab stops in the middle of an article. A
     group would have to implement roving tabindex to be usable, and roving
     tabindex plus one-of-many selection IS the tabs pattern, written out by
     hand and without the role that tells assistive technology what it is.

  2. STATE. `aria-selected` is the state a tab already has. A group of
     buttons has to borrow `aria-pressed` (which means "toggled", and
     toggling one on does not say the others went off) or `aria-current`
     (which means "the one you are on in a set of links"). Both are
     approximations of the thing tabs say exactly.

  MANUAL, not automatic, activation — and this must not be "fixed" to match
  <blocks-tabs>, whose header records the same boundary from the other side:
  the arrows move focus and Enter or Space chooses. Automatic activation
  would change the large image, the caption, and the live-region
  announcement each time a reader passes over a thumbnail on the way to the
  one they want. That is the live region spam this component is specifically
  supposed not to produce, and manual activation removes it at the source
  rather than by throttling it afterwards. It is also why arrows here do NOT
  wrap: the set is ordered, so the first image having nothing before it is
  information, and Home and End cover the long jump wrapping is usually
  reached for.

  aria-disabled RATHER THAN THE disabled ATTRIBUTE on the step buttons, and
  this is a real bug avoided rather than pedantry: pressing next repeatedly
  to the end of the set would disable the button that currently has focus,
  and a disabled element cannot hold focus, so focus would fall back to the
  document body at exactly the moment the reader was still working. The
  button stays focusable and refuses the press instead.

  THE STRIP IS THE GEAR SHELF'S STRIP — the source site's horizontal-scroller
  discipline is reused rather than re-invented: the focus reveal on the
  inline axis, which browsers do not do (Chromium treats an element with any
  sliver showing as already visible, and a sliver is exactly what a
  fractional per-view produces at an edge); `scroll-padding-inline` read
  from the computed style so the reveal and the edge fade stay on one
  number; the end snap that keeps a fade from staying lit over a strip with
  nothing more to show (measured in the source: 39px of unspent room after
  focusing the last of nine thumbnails, `data-overflow-end` still set); and
  one pixel of slack at each end of every overflow comparison, because
  fractional scroll positions are normal at fractional device pixel ratios.

  THE FILMSTRIP VARIANT is the gear shelf itself, folded in: the served
  figure list becomes a focusable native scroll viewport (`role="group"`,
  `tabindex="0"`) whose arrow keys scroll natively, with Home and End
  implemented here because they are block-axis keys the browser hands to the
  document on an inline scroller. Two audit gaps in the shelf are closed in
  the fold: the tab stop is CONDITIONAL (a strip whose images fit at the
  current width is not a tab stop that does nothing — and it is never
  demoted while it holds focus), and the group carries an OPERATING HINT
  (`aria-describedby` to visually hidden document text), because a group
  role gives the tab stop no hint that arrow keys operate it. Its step
  buttons are pointer-only (`aria-hidden`, `tabindex="-1"`, really
  `disabled`): they only scroll, a keyboard reader reaches every image
  without them, and aria-hidden must not contain anything tabbable.

  STAGE NAVIGATION is this port's addition over the source, closing its
  audit gap ("the large image is inert; changing image required reaching the
  thumbnail strip"): with a picker variant enhanced, the focused slide
  answers ArrowLeft/ArrowRight (direction-aware, so the keys match the
  visual axis in RTL), and a horizontal touch/pen swipe on the stage steps
  the set. The swipe is pointer-up delta arithmetic on an element styled
  `touch-action: pan-y pinch-zoom` — vertical page panning and pinch zoom
  stay the browser's, no preventDefault is ever called, and a mouse drag is
  ignored (mouse users have the buttons, and intercepting the drag would
  fight native image dragging).

  A CUSTOM ELEMENT, not a querySelectorAll loop at module scope. The source
  initialised with a module-scope loop, which a view-transition router
  (Astro's <ClientRouter />) defeats silently: the module runs once per
  document, the router swaps the body, and every carousel on the next page
  stays a figure list. connectedCallback fires on whatever a swap inserts,
  every time, so the platform's own upgrade machinery is the re-init
  mechanism — onPageLoad() from ./shared is deliberately unused, the same
  argument recorded for <blocks-tabs> (DECISIONS.md entry 8).
  disconnectedCallback is the full inverse: listeners released, the controls
  re-hidden, every stamped role and attribute lifted, the live region
  cleared, so an element a router lifts out and re-inserts passes through
  served-complete and re-enhances cleanly.

  HIDDEN SLIDES ARE `hidden="until-found"` (conventions §1), which the
  source's boolean hidden was not: a slide put away by the picker still
  holds caption text, and find-in-page should reach it. When the browser
  finds a match it fires `beforematch` and lifts the attribute itself; the
  handler routes that through show() so the tabs, the count, and the
  previously shown slide all follow — without moving focus, because the
  reader is mid-search. Engines without until-found read the attribute as
  boolean hidden and lose only the search reach. The lazy-image economics
  survive: a `content-visibility: hidden` subtree renders no boxes, so a
  hidden slide's lazy image is still never fetched, and warming the two
  neighbours (one `new Image()` each, once) is still what removes the
  visible delay on every press.
*/

import { prefersReducedMotion, windowRegistry } from "./shared";

const TAG_NAME = "blocks-carousel";

/** The three layouts. Every variant keeps the full accessible-name graph —
    a variant that loses semantics is a regression, not a variant. */
export type CarouselVariant = "thumbnails" | "dots" | "filmstrip";

/* ==========================================================================
   STRINGS (conventions §6)

   Flat templates with {placeholders} rather than functions, so the whole
   surface survives a JSON round-trip through the `strings` attribute.
   Several entries are consumed by the SKIN at render time (they become
   served document text — hidden-span names, the operating hint); they live
   here so behaviour and skin share one surface and one merge rule.
   ========================================================================== */

export interface CarouselStrings {
  /** The debounced live-region announcement after a slide is chosen.
      {index} {total} {description} — description is the chosen slide's
      caption, falling back to its alt text, read from the document at the
      moment of speaking so in-browser machine translation reaches it. */
  status: string;
  /** The visible (aria-hidden) position readout. {index} {total} */
  count: string;
  /** Announced in place of "group" on the picker variants, so the reader is
      told what kind of thing they have arrived at before they start
      pressing arrows in it. Set only at enhance time: until then there is
      no picker and the description would be false. */
  roleDescription: string;
  /** The tablist's accessible name. Rendered by the skin as visually hidden
      document text; the behaviour applies it as a fallback aria-label only
      when hand-written markup gave the tablist no name at all. */
  chooseImage: string;
  /** Step-button names — served by the skin as visually hidden real text
      inside each button (text survives machine translation; conventions
      §5). The behaviour never rewrites them. */
  previousImage: string;
  nextImage: string;
  /** A dot's accessible name (skin-served hidden text). The position is
      included because a dot, unlike a thumbnail, shows nothing of the image
      it stands for. {index} {total} {label} */
  dotName: string;
  /** The filmstrip's operating hint: visually hidden document text the
      scroller references via aria-describedby, so a screen-reader user
      landing on the group hears not just its label but how to drive it. */
  filmstripHint: string;
}

export const defaultCarouselStrings: CarouselStrings = {
  status: "Image {index} of {total}. {description}",
  count: "{index} / {total}",
  roleDescription: "carousel",
  chooseImage: "Choose an image",
  previousImage: "Previous image",
  nextImage: "Next image",
  dotName: "Image {index} of {total}: {label}",
  filmstripHint:
    "Horizontally scrollable. While the strip is focused, the arrow keys scroll it; Home and End jump to its ends.",
};

/*
  The one legal way to merge string layers, shared by this behaviour and the
  Astro skin. A plain spread would let an explicit `{ status: undefined }` —
  which Partial<CarouselStrings> permits, and which conditional object
  building produces naturally — clobber a default and speak "undefined"
  where a description should be. Only present string values on known keys
  override; later layers win. Same rule as mergeBeforeAfterStrings
  (DECISIONS.md entry 11).
*/
export function mergeCarouselStrings(
  ...layers: Array<Partial<CarouselStrings> | null | undefined>
): CarouselStrings {
  const merged: CarouselStrings = { ...defaultCarouselStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultCarouselStrings) bag[key] = value;
    }
  }
  return merged;
}

/** Substitutes {name} placeholders; unknown placeholders pass through. */
function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = values[key];
    return value === undefined ? whole : String(value);
  });
}

/**
 * The visible position readout ("3 / 9"), exported so the Astro skin
 * renders the SERVED count with the exact template the runtime repaints
 * with — one implementation, no drift.
 *
 * @param index 1-based position of the shown slide.
 * @param total The set size.
 * @param text  A COMPLETE strings object (merge partials first).
 */
export function carouselCountText(index: number, total: number, text: CarouselStrings): string {
  return format(text.count, { index, total });
}

/**
 * A dot's accessible name ("Image 3 of 9: The empty state"), exported for
 * the skin's served hidden-text spans. The label keeps the name graph
 * intact — a dot named by position alone tells the reader nothing about
 * the image it stands for.
 *
 * @param index 1-based position of the slide the dot chooses.
 * @param total The set size.
 * @param label The slide's short name (label, falling back caption → alt).
 * @param text  A COMPLETE strings object (merge partials first).
 */
export function carouselDotName(
  index: number,
  total: number,
  label: string,
  text: CarouselStrings,
): string {
  return format(text.dotName, { index, total, label });
}

/** Forgiving parse of the `strings` JSON attribute: a malformed value gets
    the defaults plus a console note, never a broken widget. */
function parseStrings(raw: string | null): Partial<CarouselStrings> {
  if (raw === null || raw.trim() === "") return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") out[key] = value;
      }
      return out as Partial<CarouselStrings>;
    }
  } catch {
    /* fall through to the warning */
  }
  console.warn(
    `[${TAG_NAME}] Ignoring an invalid strings attribute. Expected a JSON object of strings.`,
  );
  return {};
}

/*
  A counter for repairing hand-written markup that omitted ids the wiring
  needs (tab/panel pairs, the filmstrip hint) — the skin always renders
  them. Keyed on window through windowRegistry rather than held in module
  scope (conventions §5): two copies of core can share one page, and the
  sequence must stay single no matter which copy is asked, or a second
  registrant could mint an id the first already spent.
*/
const idSequence = windowRegistry<string, number>("blocks-carousel/id-sequence");

function nextId(suffix: string): string {
  const next = (idSequence.get("next") ?? 0) + 1;
  idSequence.set("next", next);
  return `${TAG_NAME}-${next}-${suffix}`;
}

/* ==========================================================================
   SHARED STRIP ARITHMETIC — one implementation for the thumbnail viewport
   and the filmstrip stage, so the two scrollers cannot drift apart.
   ========================================================================== */

/**
 * How far a scroller can move and where it is, in START-DISTANCE space.
 *
 * `Math.abs` is the RTL accommodation: in a right-to-left scroller,
 * `scrollLeft` runs from 0 (at the inline start, the right edge) to
 * negative `room`, so the absolute value is the distance from the inline
 * start in both directions. One pixel of slack at each end: fractional
 * scroll positions are normal at fractional device pixel ratios, and an
 * exact comparison leaves a fade showing over a strip that has nothing
 * left to reveal.
 */
function overflowState(viewport: HTMLElement): {
  room: number;
  scrollable: boolean;
  atStart: boolean;
  atEnd: boolean;
} {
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
 * and the edge fade stay on one number: whatever `scroll-padding-inline`
 * is, a focused item comes to rest clear of the fade by exactly that much.
 * `Math.min(over, short)` is the clamp for an item wider than the
 * scrollport; for any that fits, `over` is the smaller of the two and the
 * clamp does nothing.
 *
 * THE END SNAP is the source carousel's correction over the gear shelf's
 * version: reveal parks an item one `scroll-padding-inline` short of the
 * edge, so focusing the LAST one would leave that much scroll room unspent,
 * the overflow check would read the strip as having somewhere left to go,
 * and the end fade would stay lit over a strip with nothing more to show
 * (measured in the source: 39px of room, focus on the ninth of nine
 * thumbnails, scrollLeft 39 short of the end by exactly the padding).
 * Landing inside a padding's width of either end therefore goes the whole
 * way. All positions are handled through the signed scrollLeft with RTL's
 * negative range mapped explicitly, so the snap works in both directions.
 */
function revealInline(viewport: HTMLElement, element: HTMLElement, smooth: boolean): void {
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

/* ==========================================================================
   THE ELEMENT
   ========================================================================== */

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist, and
  `class X extends HTMLElement` throws at module-evaluation time — which
  would make this module unsafe to import from code that also runs
  server-side, a property every file in behaviors/ keeps (see ./shared).
  The stand-in base is never instantiated there: connectedCallback only
  exists in a browser, and the guarded define below never runs without
  customElements. This is what lets the Astro skin import this module's
  strings helpers in frontmatter.
*/
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined"
    ? (class {} as unknown as typeof HTMLElement)
    : HTMLElement;

/** An attribute this behaviour minted, so teardown removes only its own. */
interface MintedAttribute {
  el: Element;
  attr: string;
}

/** Everything teardown needs, for the two picker variants. */
interface TablistUi {
  kind: "tablist";
  stage: HTMLElement;
  controls: HTMLElement;
  track: HTMLElement;
  status: HTMLElement;
  count: HTMLElement | null;
  /** The thumbnail scroller; null for the dots variant, which does not
      scroll. */
  viewport: HTMLElement | null;
  panels: HTMLElement[];
  tabs: HTMLButtonElement[];
  steps: HTMLButtonElement[];
  aborter: AbortController;
  resizeObserver: ResizeObserver | null;
  minted: MintedAttribute[];
}

/** Everything teardown needs, for the filmstrip variant. */
interface FilmstripUi {
  kind: "filmstrip";
  stage: HTMLElement;
  controls: HTMLElement | null;
  steps: HTMLButtonElement[];
  aborter: AbortController;
  resizeObserver: ResizeObserver;
  minted: MintedAttribute[];
  /** A hint span this behaviour created because hand-written markup had
      none; removed whole on teardown. */
  createdHint: HTMLElement | null;
}

export class BlocksCarousel extends BaseElement {
  private ui: TablistUi | FilmstripUi | null = null;
  private attrStrings: Partial<CarouselStrings> = {};
  private stringsOverride: Partial<CarouselStrings> | null = null;
  private text: CarouselStrings = { ...defaultCarouselStrings };
  private current = 0;
  private total = 0;
  /** The debounce handle for the live region (see announce). */
  private pending = 0;

  /*
    Framework users set `strings` as a property, possibly before this class
    is defined; the own-property re-route in connectedCallback catches a
    pre-upgrade set. A post-attach set re-resolves and repaints the readout;
    the live region only ever speaks at the next interaction, which is the
    only moment an announcement can be true.
  */
  get strings(): Partial<CarouselStrings> | null {
    return this.stringsOverride;
  }

  set strings(value: Partial<CarouselStrings> | null) {
    this.stringsOverride = value;
    this.text = mergeCarouselStrings(this.attrStrings, this.stringsOverride);
    if (this.ui !== null && this.ui.kind === "tablist") this.paintNav(this.ui);
  }

  connectedCallback(): void {
    /* Re-entrancy gate and CSS gate in one attribute, exactly as tabs and
       before-after: connectedCallback fires again on an in-document move,
       and enhancing twice would double-bind every listener. */
    if (this.hasAttribute("data-blocks-ready")) return;

    const stage = this.querySelector<HTMLElement>(".blocks-carousel__stage");
    if (stage === null) return;

    /* An unnamed group is the defect this kit exists to prevent: a picker
       announcing "group" and nothing else, or a filmstrip tab stop with no
       name. The build guards refuse a blank label; reaching this in the
       browser means hand-written markup lost its name, and the answer is
       the same as the guards': refuse quietly, the figure list is complete. */
    if (
      !this.hasAttribute("aria-labelledby") &&
      (this.getAttribute("aria-label") ?? "").trim() === "" &&
      (this.getAttribute("label") ?? "").trim() === ""
    ) {
      return;
    }

    this.attrStrings = parseStrings(this.getAttribute("strings"));

    /* Upgrade race: a property set before define() landed on the instance
       itself, shadowing the prototype accessor. Re-route it. */
    if (Object.hasOwn(this, "strings")) {
      const own = (this as Record<string, unknown>).strings;
      delete (this as Record<string, unknown>).strings;
      if (own !== null && typeof own === "object") {
        this.stringsOverride = own as Partial<CarouselStrings>;
      }
    }
    this.text = mergeCarouselStrings(this.attrStrings, this.stringsOverride);

    /* The variant is a closed set. An unknown value is a typo that the
       build guards refuse at build time; at runtime it must NOT
       half-enhance as something else, so it refuses instead. A missing
       attribute is normalised to the default so the stylesheet's explicit
       [variant=…] selectors match hand-written markup too. */
    const variantAttr = this.getAttribute("variant");
    const variant: CarouselVariant | null =
      variantAttr === null || variantAttr === "thumbnails"
        ? "thumbnails"
        : variantAttr === "dots"
          ? "dots"
          : variantAttr === "filmstrip"
            ? "filmstrip"
            : null;
    if (variant === null) return;

    const minted: MintedAttribute[] = [];
    if (variantAttr === null) {
      this.setAttribute("variant", "thumbnails");
      minted.push({ el: this, attr: "variant" });
    }

    if (variant === "filmstrip") {
      this.enhanceFilmstrip(stage, minted);
    } else {
      this.enhanceTablist(stage, minted);
    }
  }

  disconnectedCallback(): void {
    this.teardown();
  }

  /* ------------------------------------------------------- picker variants */

  private enhanceTablist(stage: HTMLElement, minted: MintedAttribute[]): void {
    const controls = this.querySelector<HTMLElement>(".blocks-carousel__controls");
    const track = this.querySelector<HTMLElement>(".blocks-carousel__track");
    const status = this.querySelector<HTMLElement>(".blocks-carousel__status");
    if (controls === null || track === null || status === null) return;

    const count = this.querySelector<HTMLElement>(".blocks-carousel__count");
    const viewport = this.querySelector<HTMLElement>(".blocks-carousel__viewport");

    const panels = Array.from(
      stage.querySelectorAll<HTMLElement>(":scope > .blocks-carousel__slide"),
    );
    const tabs = Array.from(track.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const steps = Array.from(
      this.querySelectorAll<HTMLButtonElement>(".blocks-carousel__step[data-step]"),
    );

    /* A picker with a different number of buttons than there are images
       cannot be wired up, and half-wiring it is worse than leaving the
       figure list alone, which is a perfectly good way to read a set of
       images. One slide is a figure, not a set. */
    if (panels.length < 2 || panels.length !== tabs.length) return;

    this.total = panels.length;
    this.current = this.parseStart();

    /* The tablist's name: the skin serves it as hidden document text via
       aria-labelledby; this fallback covers hand-written markup only, so a
       nameless tablist can never reach assistive technology. */
    if (!track.hasAttribute("aria-label") && !track.hasAttribute("aria-labelledby")) {
      track.setAttribute("aria-label", this.text.chooseImage);
      minted.push({ el: track, attr: "aria-label" });
    }

    /* Announced in place of "group", so the reader is told what kind of
       thing they have arrived at before they start pressing arrows in it.
       Set here rather than in the served markup because until this method
       runs there is no picker and the description would be false. */
    this.setAttribute("aria-roledescription", this.text.roleDescription);
    minted.push({ el: this, attr: "aria-roledescription" });

    /* --- upgrade the semantics ------------------------------------------ */

    panels.forEach((panel, index) => {
      const tab = tabs[index];
      if (tab === undefined) return; // Same length by construction.

      if (panel.id === "") panel.id = nextId(`slide-${index + 1}`);
      if (tab.id === "") tab.id = nextId(`tab-${index + 1}`);
      if (!tab.hasAttribute("aria-controls")) {
        tab.setAttribute("aria-controls", panel.id);
        minted.push({ el: tab, attr: "aria-controls" });
      }

      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tab.id);
      /* The panel holds an image and a caption and nothing focusable, so
         without a tabindex there is no way to put focus on the thing that
         just changed. With it, the shown slide is a real tab stop: Tab
         reaches it forward from the content above the carousel, and from
         the picker it is Shift+Tab back through the step buttons (the
         stage PRECEDES the controls in DOM order — forward Tab from the
         tablist exits the component). The stop is what gives the stage
         arrow keys below an element to arrive on and show()'s focus-carry
         a target. ROVING, not unconditional (the
         source's blanket tabindex="0" relied on boolean hidden making the
         others unfocusable): an until-found panel's CONTENTS are skipped,
         but the element itself still generates a box and would still be a
         tab stop — a zero-size one, per hidden slide. Exactly one panel
         holds the stop; show() moves it. */
      panel.setAttribute("tabindex", index === this.current ? "0" : "-1");
      if (index !== this.current) {
        /* until-found rather than bare hidden — see the header. setAttribute
           because the `hidden` IDL property can only write the boolean
           form. */
        panel.setAttribute("hidden", "until-found");
      } else {
        panel.removeAttribute("hidden");
      }
    });

    /* Normalise the roving tabindex and selection to the start index, so a
       hand-written page whose attributes drifted still gets exactly one tab
       stop in the strip. */
    tabs.forEach((tab, index) => {
      tab.setAttribute("aria-selected", String(index === this.current));
      tab.tabIndex = index === this.current ? 0 : -1;
    });

    const aborter = new AbortController();
    const { signal } = aborter;

    const ui: TablistUi = {
      kind: "tablist",
      stage,
      controls,
      track,
      status,
      count,
      viewport,
      panels,
      tabs,
      steps,
      aborter,
      resizeObserver: null,
      minted,
    };
    this.ui = ui;

    /* --- adjacent images ------------------------------------------------ */

    /*
      Only the neighbours, and only once each. Every slide is in the
      document, so the naive version of this component downloads the whole
      set on arrival; hiding the non-current slides is what prevents that (a
      hidden element is never in the viewport, so its lazy image is never
      fetched). That leaves the opposite problem — a visible delay on every
      press — which warming the two neighbours removes. `new Image()` rather
      than a <link rel="preload">: one line, no cleanup, and the fetch it
      starts is the same one the <img> will make, so the slide resolves from
      cache when it is unhidden.
    */
    const warmed = new Set<string>();
    const warm = (index: number): void => {
      const image = panels[index]?.querySelector("img");
      if (!image) return;
      const url = image.currentSrc || image.src;
      if (!url || warmed.has(url)) return;
      warmed.add(url);
      const preload = new Image();
      preload.decoding = "async";
      preload.src = url;
    };
    const warmNeighbours = (): void => {
      warm(this.current - 1);
      warm(this.current + 1);
    };

    /* --- the strip (thumbnails only; dots do not scroll) ---------------- */

    const update = (): void => {
      if (viewport === null) return;
      const state = overflowState(viewport);
      this.toggleAttribute("data-overflow-start", state.scrollable && !state.atStart);
      this.toggleAttribute("data-overflow-end", state.scrollable && !state.atEnd);
    };

    /* --- announcing ----------------------------------------------------- */

    /*
      Written on a short delay rather than immediately, so a reader stepping
      through four images with the next button queues one announcement
      instead of four. A polite region rewritten before it has been read
      announces only the last value in most screen readers, but the delay
      makes that the behaviour rather than a hope, and it costs nothing a
      reader can perceive. The description is read from the DOCUMENT at the
      moment of speaking — caption first, alt as fallback — so in-browser
      machine translation, which rewrites text nodes and no ARIA attribute,
      reaches every announcement (the discipline before-after.ts records).
    */
    const announce = (index: number): void => {
      const caption = panels[index]?.querySelector("figcaption")?.textContent?.trim();
      const fallback = panels[index]?.querySelector("img")?.getAttribute("alt")?.trim();
      const description = caption || fallback || "";

      window.clearTimeout(this.pending);
      this.pending = window.setTimeout(() => {
        status.textContent = format(this.text.status, {
          index: index + 1,
          total: this.total,
          description,
        }).trim();
      }, 150);
    };

    /* --- selection ------------------------------------------------------ */

    const show = (index: number): void => {
      if (index === this.current || index < 0 || index >= this.total) return;

      const from = panels[this.current];
      const to = panels[index];
      const tab = tabs[index];
      if (from === undefined || to === undefined || tab === undefined) return;

      /* The panel is focusable, so it can be the active element when it is
         about to be hidden, and hiding the active element drops focus to
         the body. Carried across deliberately instead — this is also what
         makes the stage arrow keys walk the set with focus following. */
      const carriedFocus = from.contains(document.activeElement);

      /* Every tab, not just the two that changed. Arrowing moves the roving
         tabindex without selecting, so the tab holding the tab stop is not
         necessarily the selected one, and touching only the pair would
         leave two tabs at tabindex 0 and put a second tab stop inside the
         strip. */
      tabs.forEach((other, position) => {
        other.setAttribute("aria-selected", String(position === index));
        other.tabIndex = position === index ? 0 : -1;
      });

      from.setAttribute("hidden", "until-found");
      from.tabIndex = -1;
      to.removeAttribute("hidden");
      /* The panels' roving stop follows the selection — before the focus
         call below, so the carried focus lands on a focusable element. */
      to.tabIndex = 0;
      this.current = index;

      this.paintNav(ui);
      warmNeighbours();
      if (viewport !== null) revealInline(viewport, tab, true);

      if (carriedFocus) to.focus();

      announce(index);
    };

    /* Focus without selection. This is the whole of manual activation: the
       reader can look along the strip without the large image, the caption,
       and the announcement changing under them at every step. */
    const focusTab = (index: number): void => {
      const tab = tabs[index];
      if (tab === undefined) return;
      tabs.forEach((other, position) => {
        other.tabIndex = position === index ? 0 : -1;
      });
      tab.focus();
    };

    /* --- wiring --------------------------------------------------------- */

    track.addEventListener(
      "click",
      (event) => {
        const tab = (event.target as HTMLElement).closest<HTMLButtonElement>('[role="tab"]');
        if (!tab) return;
        show(tabs.indexOf(tab));
      },
      { signal },
    );

    /*
      Enter and Space are not here, because the tabs are real <button>
      elements and the browser already turns both into a click. Arrow keys,
      Home and End are, because no element gives those to a tablist for
      free. The arrows are direction-aware so they match the strip's visual
      axis in RTL. ArrowUp and ArrowDown are deliberately left alone: this
      strip is horizontal, and swallowing the vertical keys would stop the
      page scrolling from inside a component that occupies most of the
      screen. No wrap at either end — see the header.
    */
    track.addEventListener(
      "keydown",
      (event) => {
        const tab = (event.target as HTMLElement).closest<HTMLButtonElement>('[role="tab"]');
        if (!tab) return;

        const index = tabs.indexOf(tab);
        if (index < 0) return;

        const rtl = getComputedStyle(track).direction === "rtl";
        let next: number;

        switch (event.key) {
          case "ArrowRight":
            next = rtl ? Math.max(index - 1, 0) : Math.min(index + 1, this.total - 1);
            break;
          case "ArrowLeft":
            next = rtl ? Math.min(index + 1, this.total - 1) : Math.max(index - 1, 0);
            break;
          case "Home":
            next = 0;
            break;
          case "End":
            next = this.total - 1;
            break;
          default:
            return;
        }

        /* Only for the four keys that were handled. Home and End would
           otherwise scroll the document out from under a reader who was
           choosing an image. */
        event.preventDefault();
        if (next !== index) focusTab(next);
      },
      { signal },
    );

    for (const button of steps) {
      button.addEventListener(
        "click",
        () => {
          /* The refusal that aria-disabled buys: the button keeps focus and
             the press does nothing, instead of the button dying under the
             reader's focus at the end of the set. */
          if (button.getAttribute("aria-disabled") === "true") return;
          show(this.current + Number(button.dataset.step));
        },
        { signal },
      );
    }

    /* --- stage navigation (the audit-gap addition) ---------------------- */

    /*
      Arrows on the focused SLIDE, not anywhere in the stage: a caption can
      hold a link, and a reader focused on a link must keep their arrow keys
      (screen-reader virtual cursors also own arrows; scoping to the panel
      keeps the intercept as small as the feature). This selects rather than
      moves focus — the reader is on the content, deliberately stepping it —
      and the carried-focus rule in show() keeps focus on the slide that
      replaces the one that was focused.
    */
    stage.addEventListener(
      "keydown",
      (event) => {
        const panel = event.target as HTMLElement;
        if (!panels.includes(panel)) return;

        const rtl = getComputedStyle(stage).direction === "rtl";
        let delta: number;
        switch (event.key) {
          case "ArrowRight":
            delta = rtl ? -1 : 1;
            break;
          case "ArrowLeft":
            delta = rtl ? 1 : -1;
            break;
          default:
            return;
        }

        event.preventDefault();
        show(this.current + delta);
      },
      { signal },
    );

    /*
      The swipe: pointer-up delta arithmetic, touch and pen only. No
      preventDefault anywhere, so the browser keeps every gesture it owns —
      the stage's `touch-action: pan-y pinch-zoom` (set by the stylesheet
      under [data-blocks-ready]) means vertical panning and pinch zoom stay
      native, and only a horizontally-committed drag ever reaches pointerup
      with a large dx. 48px, and dominance over the vertical axis, so a
      diagonal scroll attempt never changes the image; a swipe that starts
      on a link or button is left entirely to that control.
    */
    let swipe: { id: number; x: number; y: number } | null = null;

    stage.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType === "mouse") return;
        const target = event.target as HTMLElement;
        if (target.closest("a, button, input, select, textarea, [contenteditable]")) return;
        /* The Pointer Events spec grants IMPLICIT pointer capture to
           direct-manipulation (touch) pointers only, so a touch swipe that
           ends outside the stage still delivers its pointerup here — but a
           pen stroke does not, and a ≥48px horizontal stroke plausibly ends
           past the stage's edge, where its pointerup would fire on another
           element and the swipe would silently do nothing. Capture the pen
           explicitly; the capture releases itself on pointerup. Mouse never
           reaches this line (excluded above), so native image dragging is
           untouched. */
        if (event.pointerType === "pen") stage.setPointerCapture(event.pointerId);
        swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
      },
      { signal },
    );

    stage.addEventListener(
      "pointerup",
      (event) => {
        if (swipe === null || event.pointerId !== swipe.id) return;
        const dx = event.clientX - swipe.x;
        const dy = event.clientY - swipe.y;
        swipe = null;

        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

        const rtl = getComputedStyle(stage).direction === "rtl";
        /* Content follows the finger: swiping toward the inline start pulls
           the next slide in. */
        const forward = rtl ? dx > 0 : dx < 0;
        show(this.current + (forward ? 1 : -1));
      },
      { signal },
    );

    /* The browser claimed the gesture (it became a scroll): not a swipe. */
    stage.addEventListener(
      "pointercancel",
      () => {
        swipe = null;
      },
      { signal },
    );

    /* --- find-in-page --------------------------------------------------- */

    panels.forEach((panel, index) => {
      /* The browser found a match inside a hidden slide: it fires
         beforematch at the region and lifts `hidden` itself. Routing it
         through show() brings the tabs, the count, and the previously shown
         slide along, so the widget agrees with what the reader can now see.
         No focus move: they are mid-search. Engines without until-found
         never fire this, and the listener is inert. */
      panel.addEventListener("beforematch", () => show(index), { signal });
    });

    if (viewport !== null) {
      viewport.addEventListener(
        "focusin",
        (event) => {
          const tab = (event.target as HTMLElement).closest<HTMLElement>('[role="tab"]');
          if (tab) revealInline(viewport, tab, true);
        },
        { signal },
      );

      viewport.addEventListener("scroll", update, { passive: true, signal });

      /* The viewport, because both numbers the overflow check reads are
         functions of its width: clientWidth is its own box, and scrollWidth
         follows from it, since every thumbnail is sized as a fraction of
         the scrollport. */
      ui.resizeObserver = new ResizeObserver(update);
      ui.resizeObserver.observe(viewport);
    }

    /* --- the handover --------------------------------------------------- */

    controls.hidden = false;
    this.setAttribute("data-blocks-ready", "");

    this.paintNav(ui);
    warmNeighbours();
    update();

    /* Not smooth: this is the strip arriving at its starting position, not
       the reader moving it, and a strip that scrolls itself on page load is
       the auto-advancing carousel this component exists not to be. */
    const startTab = tabs[this.current];
    if (viewport !== null && startTab !== undefined) revealInline(viewport, startTab, false);
  }

  /** The step buttons' refusal state and the visible count, from one
      writer, so the two cannot disagree with `current`. */
  private paintNav(ui: TablistUi): void {
    if (ui.count !== null) {
      ui.count.textContent = carouselCountText(this.current + 1, this.total, this.text);
    }
    for (const button of ui.steps) {
      const back = button.dataset.step === "-1";
      const spent = back ? this.current === 0 : this.current === this.total - 1;
      button.setAttribute("aria-disabled", String(spent));
    }
  }

  /* ------------------------------------------------------------ filmstrip */

  private enhanceFilmstrip(stage: HTMLElement, minted: MintedAttribute[]): void {
    const controls = this.querySelector<HTMLElement>(".blocks-carousel__controls");
    const steps = Array.from(
      this.querySelectorAll<HTMLButtonElement>(".blocks-carousel__step[data-step]"),
    );
    const slides = Array.from(
      stage.querySelectorAll<HTMLElement>(":scope > .blocks-carousel__slide"),
    );
    if (slides.length < 2) return;

    /* The scroller's name is the set's name: the same hidden document text
       (or attribute) that names the root group. Copied rather than
       duplicated so there is exactly one place the name lives. */
    const labelledBy = this.getAttribute("aria-labelledby");
    const label = this.getAttribute("aria-label") ?? this.getAttribute("label");
    stage.setAttribute("role", "group");
    minted.push({ el: stage, attr: "role" });
    if (labelledBy !== null) {
      stage.setAttribute("aria-labelledby", labelledBy);
      minted.push({ el: stage, attr: "aria-labelledby" });
    } else if (label !== null) {
      stage.setAttribute("aria-label", label);
      minted.push({ el: stage, attr: "aria-label" });
    }

    /* The operating hint (the shelf audit's gap): a group role tells a
       screen-reader user what this is but not that arrow keys drive it. The
       skin serves the hint as visually hidden document text; hand-written
       markup that omitted it gets one created from the strings surface. The
       reference is applied and removed IN LOCKSTEP with the tab stop below,
       so the hint can never describe keys that do nothing. */
    let hint = this.querySelector<HTMLElement>(".blocks-carousel__hint");
    let createdHint: HTMLElement | null = null;
    if (hint === null) {
      hint = document.createElement("span");
      hint.className = "blocks-carousel__hint blocks-visually-hidden";
      hint.textContent = this.text.filmstripHint;
      this.append(hint);
      createdHint = hint;
    }
    if (hint.id === "") hint.id = nextId("hint");
    const hintId = hint.id;

    const aborter = new AbortController();
    const { signal } = aborter;

    /*
      The conditional tab stop (the shelf audit's other gap): a strip whose
      images fit at the current width must not be a tab stop that does
      nothing — and one that is focused RIGHT NOW must never have the
      element removed from the tab order underneath the reader (the
      never-hide-under-focus discipline of DECISIONS.md entry 11). The blur
      listener re-runs the check the moment focus leaves, so the demotion is
      deferred, not skipped.
    */
    const update = (): void => {
      const state = overflowState(stage);

      this.toggleAttribute("data-scrollable", state.scrollable);
      this.toggleAttribute("data-overflow-start", state.scrollable && !state.atStart);
      this.toggleAttribute("data-overflow-end", state.scrollable && !state.atEnd);

      /* Really `disabled`, unlike the picker variants' step buttons, and
         the difference is the point: these are aria-hidden pointer-only
         conveniences that cannot hold focus, so disabling one can never
         drop focus — while an aria-disabled refusal here would leave a
         clickable button that silently does nothing. */
      for (const button of steps) {
        const back = button.dataset.step === "-1";
        button.disabled = !state.scrollable || (back ? state.atStart : state.atEnd);
      }

      if (state.scrollable) {
        stage.tabIndex = 0;
        stage.setAttribute("aria-describedby", hintId);
      } else if (document.activeElement !== stage) {
        stage.removeAttribute("tabindex");
        stage.removeAttribute("aria-describedby");
      }
    };

    /*
      A whole number of figures per press, measured from the layout rather
      than assumed, so the step matches whatever --blocks-carousel-per-view
      is at this width and a figure never comes to rest half off the edge.
      offsetLeft rather than a rect, because it is a layout position and
      does not move as the strip scrolls — and the difference between two
      offsetLefts is signed by the writing direction, so the same arithmetic
      steps the right way in RTL. Floor of the figures on screen: at 2.35
      per view that advances 2 and leaves the third, already half read, as
      the anchor for the next screenful.
    */
    const step = (direction: number): void => {
      const [first, second] = stage.children;
      const stride =
        first instanceof HTMLElement && second instanceof HTMLElement
          ? second.offsetLeft - first.offsetLeft
          : stage.clientWidth;
      const perScreen = Math.max(1, Math.floor(stage.clientWidth / Math.abs(stride) || 1));

      stage.scrollBy({
        left: direction * perScreen * stride,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    };

    for (const button of steps) {
      button.addEventListener("click", () => step(Number(button.dataset.step)), { signal });
    }

    /* A caption can hold a link; the browser's inline-axis reveal cannot be
       trusted to surface it (see revealInline). */
    stage.addEventListener(
      "focusin",
      (event) => {
        const slide = (event.target as HTMLElement).closest<HTMLElement>(
          ".blocks-carousel__slide",
        );
        if (slide) revealInline(stage, slide, true);
      },
      { signal },
    );

    /*
      Home and End, scoped to the strip's own tab stop. `event.target !==
      stage` is the scope, not a nicety: on a link inside a caption, Home
      still means the top of the page, which is what pressing it while
      reading is asking for. They are here at all because they are
      block-axis keys the browser hands to the document on an inline
      scroller — pressing End on a focused strip would jump to the foot of
      the page. A strip with nowhere to go leaves the keys alone entirely
      rather than swallowing them. Arrow keys are NOT here: a focused
      scroll container scrolls on arrows natively, which is the whole
      reason the tab stop exists.
    */
    stage.addEventListener(
      "keydown",
      (event) => {
        if (event.target !== stage) return;
        if (event.key !== "Home" && event.key !== "End") return;
        const state = overflowState(stage);
        if (!state.scrollable) return;

        event.preventDefault();
        const rtl = getComputedStyle(stage).direction === "rtl";
        const end = rtl ? -stage.scrollWidth : stage.scrollWidth;
        stage.scrollTo({
          left: event.key === "Home" ? 0 : end,
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
      },
      { signal },
    );

    stage.addEventListener("scroll", update, { passive: true, signal });

    /* Deferred demotion of the tab stop — see update(). */
    stage.addEventListener("blur", update, { signal });

    const resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(stage);

    this.ui = {
      kind: "filmstrip",
      stage,
      controls,
      steps,
      aborter,
      resizeObserver,
      minted,
      createdHint,
    };

    if (controls !== null) controls.hidden = false;
    this.setAttribute("data-blocks-ready", "");
    update();
  }

  /* ------------------------------------------------------------- internals */

  /** The `start` attribute, 1-based like the skin prop; anything unusable
      falls back to the first slide rather than to a broken index. */
  private parseStart(): number {
    const raw = Number(this.getAttribute("start"));
    return Number.isInteger(raw) && raw >= 1 && raw <= this.total ? raw - 1 : 0;
  }

  /*
    The full inverse of connectedCallback: listeners released, the controls
    re-hidden (a picker with no behaviour must leave the layout and the
    accessibility tree exactly as it was served), every stamped role and
    attribute lifted, the live region silenced. A router that lifts this
    element out and re-inserts it therefore passes through served-complete
    and re-enhances cleanly; one that discards it leaks nothing (every
    listener hangs off the aborted controller, and the observer is
    disconnected explicitly because ResizeObserver takes no signal).
  */
  private teardown(): void {
    const ui = this.ui;
    if (ui === null) return;

    window.clearTimeout(this.pending);
    ui.aborter.abort();
    ui.resizeObserver?.disconnect();

    if (ui.kind === "tablist") {
      for (const panel of ui.panels) {
        panel.removeAttribute("role");
        panel.removeAttribute("aria-labelledby");
        panel.removeAttribute("tabindex");
        panel.removeAttribute("hidden");
      }
      ui.status.textContent = "";
      ui.controls.hidden = true;
    } else {
      ui.stage.removeAttribute("tabindex");
      ui.stage.removeAttribute("aria-describedby");
      if (ui.controls !== null) ui.controls.hidden = true;
      ui.createdHint?.remove();
    }

    for (const { el, attr } of ui.minted) {
      el.removeAttribute(attr);
    }

    this.removeAttribute("data-scrollable");
    this.removeAttribute("data-overflow-start");
    this.removeAttribute("data-overflow-end");
    this.removeAttribute("data-blocks-ready");
    this.ui = null;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-carousel": BlocksCarousel;
  }
}

/*
  Guarded, because an Astro component's <script> and a page template's
  runtime import can both pull this module into one page — and duplicate
  bundles can each carry a copy — while customElements.define throws on a
  second registration of the same name. First registrant wins; the id
  sequence above is shared through the window registry either way. Off the
  DOM there is no customElements and nothing to define.

  This module is consumed by BARE IMPORT for this side effect, so it MUST be
  listed in @blocks-md/core's `sideEffects` (DECISIONS.md entry 9) — an
  optimizing bundler would otherwise drop the import and every carousel
  would ship served-only with no error anywhere.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksCarousel);
  }
}

export default BlocksCarousel;
