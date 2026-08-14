/*
  The behaviour behind <blocks-lightbox>: opt-in, per-figure image
  enlargement in a native <dialog>, with keyboard, wheel, drag, and
  double-tap zoom/pan, and prev/next flow through a gallery's set.

  THIS COMPONENT'S SERVED STATE IS NOTHING, and that is its correct served
  state rather than an exemption from conventions §1. The invariant protects
  CONTENT: the figure and the gallery ARE the served content, complete and
  correct on their own, and everything this file adds — the trigger button,
  the dialog, the zoom ladder — is interaction, which cannot exist without
  the behaviour that answers it. With the script blocked, still in flight,
  or failed, there is no trigger, no dialog, and no attribute doing nothing,
  because none of them were ever in the HTML. A figure is a figure. The
  alternative — serving a dead trigger to be wired up later — is the exact
  shape §1.2 forbids: a control whose name outlives (here: predates) its
  behaviour. Accessible names are written at the moment the intercept is
  attached, never before.

  ONE PER PAGE, and the page has an OWNER. This element enhances the whole
  document rather than its own subtree, so two of them is a question the
  file has to answer rather than an arrangement it can ignore: the first to
  connect owns every opted-in figure, a second warns and waits as a live
  standby, and an owner that disconnects hands the page to the next in line
  instead of stripping zoom from every figure on the way out. The full
  argument, including why per-instance scoping is the wrong shape here, is
  at PAGE OWNERSHIP below.

  OPT IN PER FIGURE. `<Figure zoom />` in components, `data-zoom` on the
  `<figure class="blocks-figure">` in hand-written markup, and nothing at
  all by default. A case study of interface screenshots wants this on most
  of its figures and a post with one photograph wants it on none, and
  nothing here can tell which is which. Automatic-on-every-image is also how
  a lightbox becomes the thing that fires when someone meant to select a
  caption.

  THE PLATFORM DOES THE HARD PARTS. <dialog> with showModal() gives focus
  containment, Escape, inertness of the page behind, and the top layer, all
  from the browser rather than from a keydown handler that has to get Tab
  wrapping right and will not. The enlarged image is sized in real pixels
  inside a real scroll container, so panning is native scrolling: arrow
  keys, Page keys, Home, End, trackpad, touch drag, and visible scrollbars,
  none of which had to be written.

  THE KEYBOARD ROUTE IS COMPLETE BY CONSTRUCTION, not by having been
  checked: every gesture below — wheel, pinch, double click, double tap,
  the buttons, and every zoom MODE — funnels into the same setScale()
  a key reaches. A pointer picks the point that stays still while the
  picture grows; it does not pick a level of its own. Any new mode added to
  this file MUST route through setScale() or it breaks the invariant.

  aria-disabled, NEVER disabled, on the ladder's ends — the one behavioural
  fix this port makes over its source, which used `disabled` and therefore
  dropped focus to <body> the moment a reader zoomed to the maximum with the
  button they were focused on (the precise failure its sibling carousel
  documents and avoids). aria-disabled announces the state, keeps the
  button focusable, and the activation guard below makes the press an
  honest no-op. The same discipline covers the prev/next set buttons at the
  ends of a gallery, where it is also what "focus is never dropped when the
  image swaps" rests on.

  THE SET FLOW. A trigger inside a `.blocks-gallery` opens the lightbox
  *within that gallery's set*: prev/next buttons appear (only then — a set
  of one gets no pair of dead controls), a visible aria-hidden "2 / 5"
  count updates, and a single debounced polite live region announces
  "Image N of M. <alt>" — debounced with a trailing 300ms window and an
  equality check so held-down navigation collapses to one announcement and
  a repeat announces nothing. Navigation does not wrap: a gallery is an
  ordered sequence, so "there is nothing before the first image" is
  information worth keeping, and the ends are aria-disabled rather than
  disabled for the focus reason above. On close, focus returns to the
  trigger of the image the reader was LAST inspecting (falling back to the
  opener if that figure is gone): after in-set navigation the dialog's
  subject has moved, and handing focus back three figures earlier would
  un-say what the navigation just did.

  ZOOM MODES, all through the one core: `fit="contain"` (the default — the
  whole image on screen, never upscaled), `fit="width"`, and `fit="height"`
  choose what the Fit button and the 0 key mean and where an image opens;
  `step` is the multiplier per press; `max-scale` is the ceiling. The floor
  is ALWAYS the contain scale — whatever the fit mode, zooming out far
  enough always reaches the whole image — and the fitted-width/height
  targets are still plain scales handed to setScale(), so every mode is
  keyboard-reachable by construction.

  THE WHEEL IS AN OPTION. `wheel="zoom"` (default, the source behaviour): a
  plain wheel over the picture zooms toward the pointer — defensible in a
  modal whose subject is the picture. `wheel="scroll"`: a plain wheel stays
  native scrolling everywhere, and only a pinch (Ctrl+wheel, which is what
  every engine synthesises for a trackpad pinch) zooms — for consumers whose
  readers expect a modal to scroll like a page. In both modes Ctrl/Cmd with
  a KEY remains the browser's own zoom, untouched.

  A CUSTOM ELEMENT, not an astro:page-load listener, replacing the source's
  lifecycle wiring (conventions §5): a view-transition router swaps the
  body without re-running modules, and connectedCallback fires on whatever
  the swap inserted, every time. The dialog is built lazily INSIDE the
  element on first open (a page whose figures nobody enlarged carries no
  dialog subtree), so disconnection carries the dialog away with the
  element; disconnectedCallback additionally closes it first — a modal left
  open across a navigation leaves the incoming page inert — and restores
  every figure it enhanced that is still in the document (trigger unwrapped,
  image back in place, ready mark lifted), so an element a router moves
  passes through served-complete and re-enhances cleanly.

  TOUCH keeps native pinch and native pan: pointer drag is bound to mouse
  pointers only, and nothing sets `touch-action: none`, so this file owes
  the platform no inertia model and no pinch model. Double TAP is taken,
  because `touch-action: manipulation` on the image hands it over without
  costing either of those.
*/

import { overflowState } from "./scroll-region.ts";
import { windowRegistry } from "./shared.ts";

const TAG_NAME = "blocks-lightbox";

/**
 * Is there genuinely anywhere for a drag to pan the stage?
 *
 * THE INLINE HALF IS THE KIT'S ONE OVERFLOW PREDICATE, called rather than
 * rewritten. `overflowState` (scroll-region.ts) owns the one-pixel slack and
 * the reason for it: "fractional scroll positions are normal at fractional
 * device pixel ratios, and an exact comparison leaves a fade showing over a
 * strip that has nothing left to reveal." This file used to write a raw
 * `scrollWidth > clientWidth || scrollHeight > clientHeight` — the same
 * predicate for the third time in the kit, and the only copy without the
 * slack, so at browser zoom 110% on a 1.25 DPR display a fitted image reported
 * room it did not have: the press entered drag mode, `is-dragging` put
 * `pointer-events: none` on the picture and a grabbing cursor over it, a 4px
 * tremor set `dragged`, and that flag swallowed the click BEFORE the
 * backdrop-close test. Click-to-dismiss silently did nothing on the first
 * attempt.
 *
 * TODO(shared): the block axis is still measured here, because `overflowState`
 * answers the inline axis only — the axis its three consumers (prose-pre,
 * prose-table, product-shelf, the carousel filmstrip) scroll. The epsilon and
 * the reason for it belong in one place, so the block-axis sibling
 * (`overflowStateBlock`, or a `roomBlock`/`scrollableBlock` pair on
 * `ScrollRegionState`) should land in scroll-region.ts and replace the second
 * half of this function; `SLACK` here is that file's `> 1`, restated with a
 * pointer at it rather than re-derived.
 */
function stageHasRoomToPan(stage: HTMLElement): boolean {
  const SLACK = 1;
  return overflowState(stage).scrollable || stage.scrollHeight - stage.clientHeight > SLACK;
}

/** Figures that asked for this. Everything else is untouched. */
const OPTED_IN = ".blocks-figure[data-zoom]";

/** Set once a figure has its trigger, so a second pass — a second element
    on the page, a refresh() call, a router re-insert — cannot double-wrap.
    Also the mark that makes a figure a member of a gallery's set. */
const FIGURE_READY = "data-blocks-lightbox-ready";

/** Multiplier per press when the `step` attribute is absent. 1.5 is two
    presses to more than double, which is about the rate at which a reader
    can still tell what moved. */
const DEFAULT_STEP = 1.5;

/** Default ceiling: 400% of the file's own pixels. Past that a screenshot
    is being enlarged into its own compression and there is nothing further
    to inspect. */
const DEFAULT_MAX_SCALE = 4;

/** Attribute bounds mirrored forgivingly from the skin's build guards: a
    hand-written attribute outside them gets the default plus a console
    note, never a broken widget. */
const STEP_MIN = 1.01;
const STEP_MAX = 8;
const MAX_SCALE_CEILING = 32;

/** Pixels of wheel travel that double or halve the picture. A mouse wheel
    notch is 100px in the engines that report pixels, so a notch is a
    little under a quarter of a doubling: coarse enough to get somewhere in
    two flicks, fine enough that one flick is not a different picture. A
    trackpad pinch arrives as many small deltas instead, and the same
    exponent turns them into a continuous gesture without a second code
    path. */
const WHEEL_RANGE = 320;

/** A second tap later than this is a new first tap. 350ms is above the
    ~300ms the platform itself used for double tap before `touch-action:
    manipulation` took the gesture off it, so a reader whose double tap the
    browser would have accepted is not told they were too slow. */
const TAP_WINDOW = 350;

/** Two scales this close are the same scale: floating-point arithmetic on
    measured rectangles never lands exactly on a target. */
const SCALE_EPS = 0.001;

/** Trailing debounce for the set-position live region — the same window
    the kit's other debounced announcements use: long enough to collapse a
    held-down button into one announcement, short enough to feel like a
    response rather than an afterthought. */
const ANNOUNCE_DELAY = 300;

export type LightboxWheelMode = "zoom" | "scroll";
export type LightboxFitMode = "contain" | "width" | "height";

/* ==========================================================================
   STRINGS (conventions §6)

   Every human-readable string in the widget, overridable as one object.
   Flat templates with {placeholders} rather than functions, so the whole
   surface survives a JSON round-trip through the `strings` attribute and a
   translator reorders words, not concatenation.
   ========================================================================== */

export interface LightboxStrings {
  /** Hidden text at the start of the trigger's accessible name; the
      image's own alt text follows it by being inside the button, so the
      name reads "Enlarge. Screenshot of the onboarding step" — action
      first, then the object. Keep the trailing space (or your language's
      equivalent separator). */
  enlarge: string;
  /** The zoom-in button's name (hidden text + title tooltip). */
  zoomIn: string;
  /** The zoom-out button's name. */
  zoomOut: string;
  /** The fit button's name. What "fit" targets follows the `fit` mode. */
  fitButton: string;
  /** The close button's name. */
  close: string;
  /** The previous-image button's name (set flow). */
  previous: string;
  /** The next-image button's name (set flow). */
  next: string;
  /** The dialog's accessible name. {alt} */
  enlargedImage: string;
  /** The pannable stage's accessible name (a role=group scroll
      container). */
  stage: string;
  /** The keyboard summary announced with the dialog via aria-describedby.
      The single-character shortcuts it names are WCAG 2.1.4-exempt: they
      are only active while the modal dialog has focus, and there is no
      text input anywhere inside it. */
  keys: string;
  /** The hidden subject inside the zoom readout, so the announcement is
      "Zoom 150%" rather than a bare number with no subject. Keep the
      trailing space. */
  zoomSubject: string;
  /** The zoom readout's visible value. {percent} */
  zoomLevel: string;
  /** The visible, aria-hidden set counter. {index} {total} */
  count: string;
  /** The polite live-region announcement after set navigation.
      {index} {total} {description} */
  position: string;
}

export const defaultLightboxStrings: LightboxStrings = {
  enlarge: "Enlarge. ",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  fitButton: "Fit the whole image",
  close: "Close",
  previous: "Previous image",
  next: "Next image",
  enlargedImage: "Enlarged image. {alt}",
  stage: "Enlarged image",
  keys:
    "Press plus to zoom in, minus to zoom out, zero to fit the whole image, " +
    "one for actual size, the arrow keys to pan, and Escape to close.",
  zoomSubject: "Zoom ",
  zoomLevel: "{percent}%",
  count: "{index} / {total}",
  position: "Image {index} of {total}. {description}",
};

/*
  The one legal way to merge string layers, shared with the Astro skin. A
  plain spread would let an explicit `{ keys: undefined }` — which
  Partial<LightboxStrings> permits, and which conditional object building
  produces naturally — clobber a default and hand a dialog an empty
  description. Only present string values on known keys override; later
  layers win.
*/
export function mergeLightboxStrings(
  ...layers: Array<Partial<LightboxStrings> | null | undefined>
): LightboxStrings {
  const merged: LightboxStrings = { ...defaultLightboxStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultLightboxStrings) bag[key] = value;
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

/** Forgiving parse of the `strings` JSON attribute: a malformed value gets
    the defaults plus a console note, never a broken widget. */
function parseStrings(raw: string | null): Partial<LightboxStrings> {
  if (raw === null || raw.trim() === "") return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") out[key] = value;
      }
      return out as Partial<LightboxStrings>;
    }
  } catch {
    /* fall through to the warning */
  }
  console.warn(
    `[${TAG_NAME}] Ignoring an invalid strings attribute. Expected a JSON object of strings.`,
  );
  return {};
}

/* ==========================================================================
   ICONS — inline SVG constants, replacing the source's Vite-specific
   `?raw` Phosphor imports (a bundler feature a framework-neutral behaviour
   cannot assume). Hand-drawn on a 16-unit grid, stroke-based so
   currentColor carries them through every state including forced colors.
   The innerHTML sink below only ever receives these module constants —
   never author input — which is what makes it safe.
   ========================================================================== */

const ICON_ATTRS =
  'viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" ' +
  'stroke-linecap="round" stroke-linejoin="round"';

const zoomInMark = `<svg ${ICON_ATTRS}><circle cx="6.75" cy="6.75" r="4.75"/><path d="M10.25 10.25 14 14"/><path d="M4.75 6.75h4"/><path d="M6.75 4.75v4"/></svg>`;
const zoomOutMark = `<svg ${ICON_ATTRS}><circle cx="6.75" cy="6.75" r="4.75"/><path d="M10.25 10.25 14 14"/><path d="M4.75 6.75h4"/></svg>`;
const fitMark = `<svg ${ICON_ATTRS}><path d="M13.5 5.5h-3v-3"/><path d="M2.5 5.5h3v-3"/><path d="M13.5 10.5h-3v3"/><path d="M2.5 10.5h3v3"/></svg>`;
const closeMark = `<svg ${ICON_ATTRS}><path d="m3.5 3.5 9 9"/><path d="m12.5 3.5-9 9"/></svg>`;
const prevMark = `<svg ${ICON_ATTRS}><polyline points="9.5 3.5, 5 8, 9.5 12.5"/></svg>`;
const nextMark = `<svg ${ICON_ATTRS}><polyline points="6.5 3.5, 11 8, 6.5 12.5"/></svg>`;

/** The attribute set every runtime drawing carries: aria-hidden always,
    the name as real text beside it, never inside it. */
function drawIcon(mark: string): SVGElement | null {
  const holder = document.createElement("span");
  holder.innerHTML = mark;

  const drawing = holder.querySelector("svg");
  if (!drawing) return null;

  drawing.setAttribute("class", "blocks-lightbox__icon");
  drawing.setAttribute("aria-hidden", "true");
  drawing.setAttribute("focusable", "false");

  return drawing;
}

/*
  A counter rather than crypto.randomUUID(): the dialog's label/description
  ids only have to be unique within a document, a counter guarantees that
  absolutely, and the values stay stable and readable in a debugger. Keyed
  on window through windowRegistry rather than held in module scope
  (conventions §5): two copies of core can share one page, and the sequence
  must stay single no matter which copy is asked.
*/
const idSequence = windowRegistry<string, number>("blocks-lightbox/id-sequence");

function nextUid(): string {
  const next = (idSequence.get("next") ?? 0) + 1;
  idSequence.set("next", next);
  return `${TAG_NAME}-${next}`;
}

/*
  ==========================================================================
  PAGE OWNERSHIP, and why this element needs a rule the kit's other custom
  elements do not.

  Every other component in the kit enhances its own subtree. This one
  enhances the DOCUMENT: `enhanceAll()` claims every `.blocks-figure
  [data-zoom]` on the page, wherever it is, because the figure and the
  lightbox are separate registry items coupled only by an attribute contract
  and neither can contain the other.

  So "how many are on the page" is a question this file has to answer, and
  the answer it used to give was an accident of ordering: the first element
  to connect claimed everything and stamped each figure ready; a second one
  found nothing unmarked, recorded an empty record list, and still reported
  data-blocks-ready. Its `wheel`, `fit`, `step`, `max-scale` and `strings`
  were silently dead for every figure on the page — the shape an editorial
  site gets the moment an article body is assembled from MDX partials, each
  rendering its own <Lightbox /> — and removing the first element then
  unwrapped every trigger on the page while the survivor went on claiming to
  be ready.

  FIRST CONNECTED WINS, EXPLICITLY, and the others are live standbys:

  - the list below is ordered by connection, its head is the page's owner,
    and only the owner enhances;
  - a non-owner warns once, naming what is being ignored and the fix — the
    one thing it must not be is silent;
  - when the owner disconnects it hands the page to the next in line, which
    re-enhances every figure the departing owner just unwrapped. Handing
    back rather than dropping is what makes a router swap, or an island
    unmounting, survivable.

  Scoping figures per instance by document position was the alternative and
  is worse for this component: it splits one article's figures across two
  option sets, so the same reader gets `wheel="zoom"` on one picture and
  `wheel="scroll"` on the next, and it silently enhances nothing at all when
  the single instance is rendered above its figures rather than below them.
  Ownership is page-wide because the behaviour is page-wide.

  Window-keyed for the reason every registry here is (conventions §5): two
  copies of core on one page must share one answer.
  ========================================================================== */
const ownership = windowRegistry<string, BlocksLightbox[]>("blocks-lightbox/instances");

function connectedInstances(): BlocksLightbox[] {
  let list = ownership.get("list");
  if (list === undefined) {
    list = [];
    ownership.set("list", list);
  }
  return list;
}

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
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

/** One enhanced figure, held so teardown can restore the served markup. */
interface FigureRecord {
  figure: HTMLElement;
  /** What the trigger wrapped: the <picture> when one exists (moving the
      img out of its picture would break source selection), else the img. */
  wrapped: HTMLElement;
  media: HTMLImageElement;
  button: HTMLButtonElement;
  /** The hidden action span, kept so a late strings change re-labels it. */
  action: HTMLElement;
}

/** The dialog's parts, built once per element on the first open. */
interface Parts {
  dialog: HTMLDialogElement;
  stage: HTMLElement;
  image: HTMLImageElement;
  name: HTMLElement;
  stageName: HTMLElement;
  keys: HTMLElement;
  caption: HTMLElement;
  live: HTMLElement;
  levelValue: HTMLElement;
  levelWord: HTMLElement;
  nav: HTMLElement;
  count: HTMLElement;
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
  zoomIn: HTMLButtonElement;
  zoomOut: HTMLButtonElement;
  fit: HTMLButtonElement;
  close: HTMLButtonElement;
}

export class BlocksLightbox extends BaseElement {
  private records: FigureRecord[] = [];
  private parts: Parts | null = null;

  private attrStrings: Partial<LightboxStrings> = {};
  private stringsOverride: Partial<LightboxStrings> | null = null;
  private text: LightboxStrings = { ...defaultLightboxStrings };

  private wheelMode: LightboxWheelMode = "zoom";
  private fitMode: LightboxFitMode = "contain";
  private step = DEFAULT_STEP;
  private maxScale = DEFAULT_MAX_SCALE;

  /** The button that opened the dialog, so focus can be put back on it. */
  private opener: HTMLButtonElement | null = null;
  /** The trigger of the image currently on the stage — where focus
      returns after in-set navigation (see the header). */
  private currentTrigger: HTMLButtonElement | null = null;

  /** The gallery set the open image belongs to; a lone figure is a set of
      one and shows no navigation. */
  private setFigures: HTMLElement[] = [];
  private setIndex = 0;

  /** Intrinsic pixels, read off the width/height attributes the figure
      guards require on both authoring paths — which is why the readout can
      say "100%" and mean it. */
  private naturalWidth = 0;
  private naturalHeight = 0;

  /** The scale at which the whole image is on screen — measured after
      layout, because the browser has already done the fitting and its
      answer is the true one. Never above 1: fit does not upscale. This is
      the FLOOR in every fit mode. */
  private fitScale = 1;
  /** What the Fit button and the 0 key go to: the contain scale by
      default, the width- or height-filling scale under those modes. Always
      >= fitScale, so the floor still reaches the whole image. */
  private fitTarget = 1;
  private scale = 1;

  private dragging = false;
  private dragged = false;
  private originX = 0;
  private originY = 0;
  private scrollX = 0;
  private scrollY = 0;
  private downX = 0;
  private downY = 0;
  private tapTime = 0;
  private tapX = 0;
  private tapY = 0;

  private announceTimer: ReturnType<typeof setTimeout> | null = null;
  private lastAnnounced = "";

  /*
    Framework users set `strings` as a property, possibly before this class
    is defined; the own-property re-route in connectedCallback catches a
    pre-upgrade set. A post-attach set re-resolves and re-labels the static
    text (trigger names, button names, the keys sentence), so late
    localisation is applied rather than queued.
  */
  get strings(): Partial<LightboxStrings> | null {
    return this.stringsOverride;
  }

  set strings(value: Partial<LightboxStrings> | null) {
    this.stringsOverride = value;
    if (this.hasAttribute("data-blocks-ready")) {
      this.resolveText();
      this.repaintStrings();
    }
  }

  connectedCallback(): void {
    /* Re-entrancy gate and contract gate in one attribute, exactly as the
       kit's other elements: connectedCallback fires again on an
       in-document move, and enhancing twice would double-wrap every
       figure. */
    if (this.hasAttribute("data-blocks-ready")) return;

    this.resolveOptions();
    this.attrStrings = parseStrings(this.getAttribute("strings"));

    /* Upgrade race: a property set before define() landed on the instance
       itself, shadowing the prototype accessor. Re-route it. */
    if (Object.hasOwn(this, "strings")) {
      const own = (this as Record<string, unknown>).strings;
      delete (this as Record<string, unknown>).strings;
      if (own !== null && typeof own === "object") {
        this.stringsOverride = own as Partial<LightboxStrings>;
      }
    }

    this.resolveText();

    /* Registered before anything is claimed, so the head of the list is the
       page's owner by construction rather than by a separate flag that could
       disagree with it. */
    const list = connectedInstances();
    if (!list.includes(this)) list.push(this);

    if (list[0] === this) {
      this.enhanceAll();
    } else {
      console.warn(
        `[${TAG_NAME}] More than one <${TAG_NAME}> is connected to this page. ` +
          `The first one owns every .blocks-figure[data-zoom] in the document, so THIS one's ` +
          `wheel, fit, step, max-scale and strings are not applied to any figure. ` +
          `Render the component once per page and put the options on that one — it already ` +
          `enhances the whole document, wherever the figures are. ` +
          `This element stays registered and takes the page over if the first is removed.`,
      );
    }

    /* Set even when no opted-in figure exists yet — and on a standby, which
       is attached and doing its job by waiting. The mark means "this
       element's behaviour is attached", and refresh() covers figures that
       arrive later. The dialog is built lazily on first open. */
    this.setAttribute("data-blocks-ready", "");
  }

  disconnectedCallback(): void {
    this.teardown();
  }

  /**
   * Enhance figures added to the document after this element connected
   * (a client-side content refresh, an infinite scroll). Idempotent: a
   * figure already carrying its trigger is skipped.
   *
   * Forwarded to the page's owner when called on a standby, rather than
   * quietly doing nothing: a caller asking for the document's figures to be
   * re-scanned means the document, not this element, and the ownership rule
   * above is not something a consumer should have to know to call this.
   */
  refresh(): void {
    const owner = connectedInstances()[0];
    if (owner === undefined) return;
    if (owner !== this) {
      owner.refresh();
      return;
    }
    if (this.hasAttribute("data-blocks-ready")) this.enhanceAll();
  }

  /* ------------------------------------------------------------ options */

  private resolveOptions(): void {
    /* Each mirror is forgiving where the skin's build guard is strict
       (conventions §8): hand-written markup outside the bounds gets the
       default plus a console note, never a widget that throws on click. */
    const wheel = this.getAttribute("wheel");
    if (wheel === "zoom" || wheel === "scroll") {
      this.wheelMode = wheel;
    } else if (wheel !== null) {
      console.warn(`[${TAG_NAME}] wheel="${wheel}" is not "zoom" or "scroll"; using "zoom".`);
    }

    const fit = this.getAttribute("fit");
    if (fit === "contain" || fit === "width" || fit === "height") {
      this.fitMode = fit;
    } else if (fit !== null) {
      console.warn(
        `[${TAG_NAME}] fit="${fit}" is not "contain", "width", or "height"; using "contain".`,
      );
    }

    const step = this.getAttribute("step");
    if (step !== null) {
      const value = Number(step);
      if (Number.isFinite(value) && value >= STEP_MIN && value <= STEP_MAX) {
        this.step = value;
      } else {
        console.warn(
          `[${TAG_NAME}] step="${step}" is outside ${String(STEP_MIN)}–${String(STEP_MAX)}; using ${String(DEFAULT_STEP)}. A step of 1 is a ladder that never moves.`,
        );
      }
    }

    const max = this.getAttribute("max-scale");
    if (max !== null) {
      const value = Number(max);
      if (Number.isFinite(value) && value > 1 && value <= MAX_SCALE_CEILING) {
        this.maxScale = value;
      } else {
        console.warn(
          `[${TAG_NAME}] max-scale="${max}" is not a number above 1 and at most ${String(MAX_SCALE_CEILING)}; using ${String(DEFAULT_MAX_SCALE)}.`,
        );
      }
    }
  }

  private resolveText(): void {
    /* mergeLightboxStrings, not a spread: an explicit undefined entry
       (legal under Partial<LightboxStrings>) must never clobber a
       default. */
    this.text = mergeLightboxStrings(this.attrStrings, this.stringsOverride);
  }

  /** Re-label every static string after a late `strings` set. Per-image
      text (the dialog name, the announcement) reformats on the next
      populate/navigation, from the same templates. */
  private repaintStrings(): void {
    for (const record of this.records) {
      record.action.textContent = this.text.enlarge;
    }
    const parts = this.parts;
    if (parts === null) return;
    this.labelControl(parts.zoomIn, this.text.zoomIn);
    this.labelControl(parts.zoomOut, this.text.zoomOut);
    this.labelControl(parts.fit, this.text.fitButton);
    this.labelControl(parts.close, this.text.close);
    this.labelControl(parts.prev, this.text.previous);
    this.labelControl(parts.next, this.text.next);
    parts.keys.textContent = this.text.keys;
    parts.stageName.textContent = this.text.stage;
    parts.levelWord.textContent = this.text.zoomSubject;
  }

  /* -------------------------------------------------------- enhancement */

  private enhanceAll(): void {
    const figures = document.querySelectorAll<HTMLElement>(OPTED_IN);
    for (const figure of figures) {
      if (figure.hasAttribute(FIGURE_READY)) continue;
      this.enhanceFigure(figure);
    }
  }

  /*
    The trigger wraps the image rather than being laid over it. An overlay
    would have to be told the picture's height, which changes with the
    viewport, and would sit over the caption whenever it guessed wrong.
    Wrapping costs nothing here because the kit's figure styles select the
    image by ITS OWN class (.blocks-figure__media), which travels with the
    element wherever it is moved — the source needed a restore rule because
    its markdown path styled through child combinators; the kit does not.
    The <figure> stays exactly where it was in the flow, so every width
    tier still applies.
  */
  private enhanceFigure(figure: HTMLElement): void {
    const media = figure.querySelector<HTMLImageElement>("img");
    const alt = media?.getAttribute("alt")?.trim() ?? "";

    /*
      No alt, no trigger. The button's whole accessible name is the enlarge
      action plus the image's own description, so on a decorative image it
      would announce an action with no object. The figure component refuses
      `zoom` with `decorative` at build time; this is the same rule where
      there is no build to refuse it.
    */
    if (!media || alt === "") return;

    const wrapped: HTMLElement = media.closest("picture") ?? media;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "blocks-lightbox__trigger";
    button.setAttribute("data-blocks-part", "lightbox-trigger");

    /* Real text ahead of the image, so the name reads "Enlarge.
       Screenshot of the onboarding step" with the action first. The
       image's alt supplies the rest of the name simply by being inside
       the button, which is why this is a span of document text and not an
       aria-label that would replace it (conventions §5). */
    const action = document.createElement("span");
    action.className = "blocks-visually-hidden";
    action.textContent = this.text.enlarge;

    const mark = document.createElement("span");
    mark.className = "blocks-lightbox__trigger-mark";
    mark.setAttribute("data-blocks-part", "lightbox-trigger-mark");
    mark.setAttribute("aria-hidden", "true");

    const drawing = drawIcon(zoomInMark);
    if (drawing) mark.append(drawing);

    /* The listener is attached before the button enters the document, so
       the name never exists without the behaviour it names (conventions
       §1.2). */
    button.addEventListener("click", () => {
      this.open(button, figure);
    });

    wrapped.replaceWith(button);
    button.append(action, wrapped, mark);

    figure.setAttribute(FIGURE_READY, "");
    this.records.push({ figure, wrapped, media, button, action });
  }

  /* ------------------------------------------------------------- dialog */

  private build(): Parts {
    const uid = nextUid();

    const dialog = document.createElement("dialog");
    dialog.className = "blocks-lightbox__dialog";
    dialog.setAttribute("data-blocks-part", "lightbox-dialog");
    dialog.setAttribute("aria-labelledby", `${uid}-name`);
    dialog.setAttribute("aria-describedby", `${uid}-keys`);

    /* The dialog's name and its keyboard summary are hidden DOCUMENT TEXT
       referenced by id — not aria-label strings — so they survive machine
       translation and compose (conventions §5). */
    const name = document.createElement("p");
    name.id = `${uid}-name`;
    name.className = "blocks-visually-hidden";

    const keys = document.createElement("p");
    keys.id = `${uid}-keys`;
    keys.className = "blocks-visually-hidden";
    keys.textContent = this.text.keys;

    const stageName = document.createElement("span");
    stageName.id = `${uid}-stage-name`;
    stageName.className = "blocks-visually-hidden";
    stageName.textContent = this.text.stage;

    /*
      THE LIVE REGION for set navigation: one, polite, debounced. role=
      status rather than aria-live on a busy element so the whole node's
      text is the announcement and nothing else ever speaks through it.
      Separate from the zoom <output> because the two report different
      facts at different moments — and the output updates only when its
      text actually changes, so a navigation that lands on the same fit
      percentage does not double-announce.
    */
    const live = document.createElement("p");
    live.className = "blocks-visually-hidden";
    live.setAttribute("data-blocks-part", "lightbox-live");
    live.setAttribute("role", "status");

    const bar = document.createElement("div");
    bar.className = "blocks-lightbox__bar";
    bar.setAttribute("data-blocks-part", "lightbox-bar");

    const tools = document.createElement("div");
    tools.className = "blocks-lightbox__tools";
    tools.setAttribute("data-blocks-part", "lightbox-tools");

    /*
      The set navigation, present only when a gallery set is open (updateNav
      hides it for a set of one — a pair of controls that can never do
      anything is noise, not affordance). Prev, the count, then next, so
      the pointer's reading order and the tab order agree with the
      timeline.
    */
    const nav = document.createElement("div");
    nav.className = "blocks-lightbox__nav";
    nav.setAttribute("data-blocks-part", "lightbox-nav");

    const prev = this.control(this.text.previous, "prev", prevMark);
    const next = this.control(this.text.next, "next", nextMark);

    /* Visible position, aria-hidden: the live region announces the same
       fact with the image's description attached, and a counter announced
       twice is a counter trusted once. Tabular figures so the bar does not
       twitch between "9 / 12" and "10 / 12". */
    const count = document.createElement("span");
    count.className = "blocks-lightbox__count blocks-tabular";
    count.setAttribute("data-blocks-part", "lightbox-count");
    count.setAttribute("aria-hidden", "true");

    nav.append(prev, count, next);

    /* The zoom ladder as one group, and Close on its own at the far end.
       Close is the one control here that discards what the reader was
       doing, and the corner it sits in is where a reader of any
       full-screen view already looks for it. The group also gives the
       readout two neighbours that explain it: a minus on one side and a
       plus on the other. */
    const zoomGroup = document.createElement("div");
    zoomGroup.className = "blocks-lightbox__zoom";
    zoomGroup.setAttribute("data-blocks-part", "lightbox-zoom");

    const zoomOut = this.control(this.text.zoomOut, "out", zoomOutMark);
    const zoomIn = this.control(this.text.zoomIn, "in", zoomInMark);
    const fit = this.control(this.text.fitButton, "fit", fitMark);
    const close = this.control(this.text.close, "close", closeMark);

    /*
      <output> rather than a <span> with aria-live. It carries role=status
      natively, so a zoom change is announced without a live region
      attribute to forget, and it is the element the HTML specification
      defines for the result of a calculation the user drove. The subject
      word is inside the output rather than beside it, so the announcement
      is "Zoom 150%" rather than a bare number arriving with no subject;
      it is a child element instead of part of the value because
      output.value is a textContent setter and would delete it on the
      first update.
    */
    const level = document.createElement("output");
    level.className = "blocks-lightbox__level blocks-tabular";
    level.setAttribute("data-blocks-part", "lightbox-level");

    const levelWord = document.createElement("span");
    levelWord.className = "blocks-visually-hidden";
    levelWord.textContent = this.text.zoomSubject;

    const levelValue = document.createElement("span");

    level.append(levelWord, levelValue);
    zoomGroup.append(zoomOut, level, zoomIn, fit);
    tools.append(nav, zoomGroup, close);
    bar.append(tools);

    const stage = document.createElement("div");
    stage.className = "blocks-lightbox__stage";
    stage.setAttribute("data-blocks-part", "lightbox-stage");
    /*
      The scroll container, and therefore a tab stop with a name: an
      overflow container only a mouse can reach fails WCAG 2.1.1 —
      Chromium makes them focusable on its own, Firefox and Safari do not,
      and a tab stop that announces nothing is the other half of that
      failure. role=group, NOT role=region: region is a landmark and would
      put an entry in the rotor for a dialog that is already announced as
      a dialog; group takes a name the same way and is announced on entry
      without touching the landmark outline. This is also where focus goes
      on open, so the arrow keys pan immediately rather than after a Tab —
      showModal() would otherwise land on the first bar button.
    */
    stage.tabIndex = 0;
    stage.setAttribute("role", "group");
    stage.setAttribute("aria-labelledby", stageName.id);

    const image = document.createElement("img");
    image.className = "blocks-lightbox__image is-fit";
    image.setAttribute("data-blocks-part", "lightbox-image");
    /* Usually already in cache: a single-file figure's URL is the one the
       figure just displayed. A srcset figure may re-select a LARGER
       candidate for the full-screen stage (see populate) — that fetch is
       async regardless of this hint, and the load listener below owns
       the re-measure when it lands. */
    image.decoding = "sync";

    stage.append(image);

    const caption = document.createElement("p");
    caption.className = "blocks-lightbox__caption";
    caption.setAttribute("data-blocks-part", "lightbox-caption");

    /* The hidden text nodes are position: absolute (visually hidden), so
       the dialog's three-row grid — bar, stage, caption — sees only its
       three in-flow children. */
    dialog.append(name, keys, stageName, live, bar, stage, caption);
    this.append(dialog);

    dialog.addEventListener("click", (event) => {
      this.onDialogClick(event);
    });
    dialog.addEventListener("keydown", (event) => {
      this.onDialogKey(event);
    });
    dialog.addEventListener("close", () => {
      this.onClose();
    });
    /*
      NOT passive. A wheel listener on an ordinary element defaults to
      passive only on window, document, and body, but a default is worth
      nothing to rely on when the whole point of the handler is that it
      sometimes calls preventDefault. Stated, so a reader does not have to
      know which of those three this is.
    */
    dialog.addEventListener("wheel", (event) => this.onWheel(event), { passive: false });
    stage.addEventListener("pointerdown", (event) => {
      this.onPointerDown(event);
    });
    stage.addEventListener("pointerup", (event) => {
      this.onStageTap(event);
    });
    image.addEventListener("dblclick", (event) => {
      this.toggleZoom(event.clientX, event.clientY);
    });
    /*
      Fires whenever a newly assigned file finishes decoding. The
      width/height attributes reserve the box's ASPECT, but .is-fit's
      `inline-size: auto` overrides the width presentational hint, so an
      undecoded img lays out at the default object size (~300px) — a fit
      measured then floors the ladder far below the real fit, makes the
      readout lie, and lets "Zoom in" visibly shrink the picture.
      remeasure() corrects the fits the moment the pixels exist and
      no-ops while the dialog is closed.
    */
    image.addEventListener("load", () => {
      this.remeasure();
    });

    return {
      dialog,
      stage,
      image,
      name,
      stageName,
      keys,
      caption,
      live,
      levelValue,
      levelWord,
      nav,
      count,
      prev,
      next,
      zoomIn,
      zoomOut,
      fit,
      close,
    };
  }

  private control(text: string, action: string, mark: string): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "blocks-lightbox__button";
    button.setAttribute("data-blocks-part", "lightbox-button");
    button.dataset.act = action;

    const drawing = drawIcon(mark);
    if (drawing) button.append(drawing);

    /*
      The name as real visually hidden text rather than an aria-label
      (conventions §5): text in the document survives machine translation
      and composes with whatever else is in the button. The drawing above
      is aria-hidden, so this span is the whole of the accessible name and
      there is no configuration in which the control is an icon alone.
    */
    const label = document.createElement("span");
    label.className = "blocks-visually-hidden";
    label.textContent = text;
    button.append(label);

    /* And the same words again as a tooltip, for the reader who can see
       the glyph but has no idea that corners pointing inward means "fit".
       A screen reader that also reads title as a description will say the
       word twice, which is a small cost against an icon-only control whose
       meaning is otherwise a guess. */
    button.title = text;

    return button;
  }

  private labelControl(button: HTMLButtonElement, text: string): void {
    const label = button.querySelector(".blocks-visually-hidden");
    if (label) label.textContent = text;
    button.title = text;
  }

  /* ---------------------------------------------------- opening & the set */

  private open(trigger: HTMLButtonElement, figure: HTMLElement): void {
    this.parts ??= this.build();
    this.opener = trigger;
    this.currentTrigger = trigger;

    /*
      THE SET: the zoom-enabled member figures of the closest gallery, in
      document order — computed at open time from the DOM rather than
      cached at enhance time, so members another <blocks-lightbox> (or a
      later refresh()) enhanced still count, and a figure removed since is
      not navigated to. A figure outside any gallery is a set of one.
    */
    const gallery = figure.closest(".blocks-gallery");
    this.setFigures = gallery
      ? Array.from(gallery.querySelectorAll<HTMLElement>(`.blocks-figure[${FIGURE_READY}]`))
      : [figure];
    const index = this.setFigures.indexOf(figure);
    if (index < 0) {
      this.setFigures = [figure];
      this.setIndex = 0;
    } else {
      this.setIndex = index;
    }

    this.populate(figure);
    this.parts.dialog.showModal();

    /* The fits go stale when the viewport changes while the dialog is
       open (a rotation, a window drag): live only while open, removed in
       onClose and in teardown. Re-adding the same bound reference on a
       later open is the platform's own no-op. */
    window.addEventListener("resize", this.onWindowResize);

    /* After showModal, so the element is laid out and the measured
       rectangles are real. */
    this.measureFits();
    this.scale = this.fitTarget;
    this.applyScale();
    this.updateNav();

    /* A fresh dialog announcement covers the opening image; the position
       region speaks only for navigation within the set. */
    this.lastAnnounced = "";
    this.parts.live.textContent = "";

    this.parts.stage.focus();
  }

  /** Put one figure's image, name, and caption on the stage. */
  private populate(figure: HTMLElement): void {
    const parts = this.parts;
    if (parts === null) return;

    const media =
      figure.querySelector<HTMLImageElement>("img.blocks-figure__media") ??
      figure.querySelector<HTMLImageElement>("img");
    if (!media) return;

    const alt = media.getAttribute("alt") ?? "";
    this.naturalWidth = Number(media.getAttribute("width")) || media.naturalWidth;
    this.naturalHeight = Number(media.getAttribute("height")) || media.naturalHeight;

    /*
      THE ENLARGED COPY'S FILE. Copying `currentSrc` alone would break the
      real-pixel contract for srcset figures: the figure's own <img> chose
      a candidate for the reading column, and that width-limited file
      stretched across a full-screen stage makes the "100%" readout a lie
      and hands the zoom ladder compression to inspect. So when the figure
      carries candidates, the candidate LIST is copied with sizes="100vw"
      (the stage spans the viewport) and the browser re-selects the
      full-screen-appropriate file — while width/height below still
      declare the FULL asset's intrinsic pixels, which is what keeps
      real-pixel sizing honest. A <picture> figure contributes its ACTIVE
      source's srcset (the dark variant the reader is looking at is the
      one that gets enlarged). Single-file figures keep the source
      behaviour verbatim: currentSrc, else src.
    */
    const candidates = this.activeSrcset(media);
    if (candidates !== null) {
      parts.image.sizes = "100vw";
      parts.image.srcset = candidates;
    } else {
      parts.image.removeAttribute("srcset");
      parts.image.removeAttribute("sizes");
    }
    parts.image.src = media.currentSrc || media.src;
    parts.image.alt = alt;
    /* The intrinsic pair travels with the image for the same reason the
       figure guards require it: it declares the full asset's real
       pixels — the denominator of every scale and of the readout's
       "100%". It does NOT make an undecoded file measurable: .is-fit's
       `inline-size: auto` overrides the width presentational hint, so
       until the file decodes the img lays out at the default object
       size; the load listener in build() owns that correction. */
    parts.image.width = this.naturalWidth;
    parts.image.height = this.naturalHeight;

    parts.name.textContent = format(this.text.enlargedImage, { alt });

    const caption = figure.querySelector("figcaption")?.textContent?.trim() ?? "";
    parts.caption.textContent = caption;
    parts.caption.hidden = caption.length === 0;

    /* Start fitted. The class is what lets CSS do the fitting, which means
       the measurement in measureFits() is of a real layout rather than of
       a guess. */
    parts.image.classList.add("is-fit");
    parts.image.style.removeProperty("width");
  }

  /** The candidate list the enlarged copy re-selects from: the active
      <picture> source's srcset when the figure serves variants (matched
      by its media query, mirroring the browser's first-match rule;
      type-gated sources are skipped rather than sniffed — decoder
      support is the browser's call, and the img's own candidates are a
      safe fallback), else the img's own srcset, else null for
      single-file figures. */
  private activeSrcset(media: HTMLImageElement): string | null {
    const picture = media.closest("picture");
    if (picture) {
      for (const source of picture.querySelectorAll("source")) {
        if (source.getAttribute("type") !== null) continue;
        const condition = source.getAttribute("media");
        if (
          condition !== null &&
          condition.trim() !== "" &&
          !window.matchMedia(condition).matches
        ) {
          continue;
        }
        const set = source.getAttribute("srcset");
        if (set !== null && set.trim() !== "") return set;
      }
    }
    const set = media.getAttribute("srcset");
    return set !== null && set.trim() !== "" ? set : null;
  }

  /*
    The contain scale is MEASURED (the browser has already done the
    fitting; its answer is the true one); the width/height fit targets are
    computed against the stage's content box, which is read once here
    rather than re-derived per gesture. Both targets are still plain scale
    numbers handed to setScale(), so every fit mode stays on the one
    keyboard-reachable core. Two events change the truth after that read —
    the file decoding and the viewport resizing — and both re-enter
    through remeasure() below.
  */
  private measureFits(): void {
    const parts = this.parts;
    if (parts === null) return;

    const shown = parts.image.getBoundingClientRect().width;
    this.fitScale = shown > 0 && this.naturalWidth > 0 ? Math.min(1, shown / this.naturalWidth) : 1;

    if (this.fitMode === "contain") {
      this.fitTarget = this.fitScale;
      return;
    }

    const stageBox = parts.stage.getBoundingClientRect();
    const style = getComputedStyle(parts.stage);
    const availW =
      stageBox.width - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
    const availH =
      stageBox.height -
      Number.parseFloat(style.paddingTop) -
      Number.parseFloat(style.paddingBottom);

    /* Fit never upscales (min 1), and the target is clamped into
       [fitScale, maxScale] so the floor still shows the whole image and
       the ceiling still holds. */
    const raw =
      this.fitMode === "width"
        ? this.naturalWidth > 0
          ? availW / this.naturalWidth
          : 1
        : this.naturalHeight > 0
          ? availH / this.naturalHeight
          : 1;

    this.fitTarget = Math.min(this.maxScale, Math.max(this.fitScale, Math.min(1, raw)));
  }

  /*
    Re-derive the fits after the truth changes — the image decoded (a
    set-navigation to a lazy, not-yet-fetched member measured the default
    object size, not the picture) or the viewport resized while the
    dialog was open — and re-apply the reader's state against the
    corrected bounds. Measuring the contain scale requires the FITTED
    layout, so a zoomed image is returned to is-fit for the measurement
    and restored: two forced layouts, on events rare by construction.
    Intent is preserved by meaning, not by number: an image at the fit
    target stays at the (new) fit target, one at the floor stays at the
    floor, and a hand-picked zoom keeps its scale clamped into the
    corrected range.
  */
  private remeasure(): void {
    const parts = this.parts;
    if (parts === null || !parts.dialog.open) return;

    const atTarget = Math.abs(this.scale - this.fitTarget) < SCALE_EPS;
    const atFloor = this.scale <= this.fitScale + SCALE_EPS;

    const zoomed = !parts.image.classList.contains("is-fit");
    const width = parts.image.style.getPropertyValue("width");
    if (zoomed) {
      parts.image.classList.add("is-fit");
      parts.image.style.removeProperty("width");
    }
    this.measureFits();
    if (zoomed) {
      parts.image.classList.remove("is-fit");
      if (width !== "") parts.image.style.setProperty("width", width);
    }

    this.scale = atTarget
      ? this.fitTarget
      : atFloor
        ? this.fitScale
        : Math.min(this.maxScale, Math.max(this.fitScale, this.scale));
    this.applyScale();
  }

  private readonly onWindowResize = (): void => {
    this.remeasure();
  };

  private navigate(delta: -1 | 1): void {
    const next = this.setIndex + delta;
    /* No wrap: a gallery is an ordered sequence, and the aria-disabled
       ends carry that fact. A guarded click here is the belt to that
       braces. */
    if (next < 0 || next >= this.setFigures.length) return;

    const figure = this.setFigures[next];
    if (figure === undefined) return;

    this.setIndex = next;

    /* Focus is untouched through the swap: the reader's focus stays on
       the button they pressed (aria-disabled at the ends never removes
       it), and everything else changes under them — never out from under
       them. */
    this.currentTrigger = figure.querySelector<HTMLButtonElement>(".blocks-lightbox__trigger");
    this.populate(figure);
    this.measureFits();
    this.scale = this.fitTarget;
    this.applyScale();
    this.updateNav();
    this.announcePosition();
  }

  private updateNav(): void {
    const parts = this.parts;
    if (parts === null) return;

    const total = this.setFigures.length;

    /* A set of one shows no navigation at all: a prev/next pair that can
       never do anything is noise, not affordance. [hidden] is restated at
       guard specificity in lightbox.css. */
    parts.nav.hidden = total < 2;
    if (total < 2) return;

    parts.count.textContent = format(this.text.count, {
      index: this.setIndex + 1,
      total,
    });
    this.setDisabled(parts.prev, this.setIndex === 0);
    this.setDisabled(parts.next, this.setIndex === total - 1);
  }

  /*
    The debounced polite announcement: a trailing window collapses a run of
    presses into the one position the reader settled on, and the equality
    check kills repeats — an announcement that says nothing new is an
    interruption, not information.
  */
  private announcePosition(): void {
    const parts = this.parts;
    if (parts === null) return;

    if (this.announceTimer !== null) clearTimeout(this.announceTimer);
    this.announceTimer = setTimeout(() => {
      this.announceTimer = null;
      const message = format(this.text.position, {
        index: this.setIndex + 1,
        total: this.setFigures.length,
        description: parts.image.alt,
      });
      if (message === this.lastAnnounced) return;
      this.lastAnnounced = message;
      parts.live.textContent = message;
    }, ANNOUNCE_DELAY);
  }

  private onClose(): void {
    window.removeEventListener("resize", this.onWindowResize);

    if (this.announceTimer !== null) {
      clearTimeout(this.announceTimer);
      this.announceTimer = null;
    }

    /*
      Focus returns to the trigger of the image the reader was LAST
      inspecting, not necessarily the one they opened: after in-set
      navigation the dialog's subject has moved, and the reading position
      should land beside it. When no navigation happened the current
      trigger IS the opener, so the common case is the classic dialog
      contract unchanged. isConnected guards both against a figure a
      router swap has already discarded.
    */
    const target =
      this.currentTrigger?.isConnected === true
        ? this.currentTrigger
        : this.opener?.isConnected === true
          ? this.opener
          : null;
    target?.focus();

    this.opener = null;
    this.currentTrigger = null;
  }

  /* --------------------------------------------------------------- zoom */

  /**
   * Resize the picture and hold one point of it still.
   *
   * The anchor is a client coordinate: the pixel of the window that should
   * be looking at the same part of the photograph afterwards as before. A
   * wheel, a double click, and a double tap pass the pointer, so the
   * picture grows toward the thing being examined. A key press passes
   * nothing and gets the middle of the view, which is the only point a
   * keyboard reader can be said to be pointing at.
   *
   * Both positions are MEASURED rather than computed. The image is centred
   * by the grid until it outgrows the stage and start-aligned after that,
   * it has a padding ring around it, and it may or may not have a
   * scrollbar, so arithmetic that predicts where it will land has three
   * chances to be wrong. getBoundingClientRect after the size change has
   * none: reading it forces the layout the browser was going to do anyway,
   * and the answer is the real one.
   */
  private applyScale(anchorX?: number, anchorY?: number): void {
    const parts = this.parts;
    if (parts === null) return;

    const { stage, image, levelValue, zoomIn, zoomOut, fit } = parts;

    const stageBox = stage.getBoundingClientRect();
    const before = image.getBoundingClientRect();

    const pointX = anchorX ?? stageBox.left + stage.clientWidth / 2;
    const pointY = anchorY ?? stageBox.top + stage.clientHeight / 2;

    /* Where the anchor sits in the picture's own coordinates, as a
       fraction of its width and height. Clamped, because an anchor outside
       the picture (the padding ring, or a pinch centred off the edge)
       still has to resolve to a point on it. */
    const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
    const fx = before.width > 0 ? clamp01((pointX - before.left) / before.width) : 0.5;
    const fy = before.height > 0 ? clamp01((pointY - before.top) / before.height) : 0.5;

    if (this.scale <= this.fitScale + SCALE_EPS) {
      this.scale = this.fitScale;
      image.classList.add("is-fit");
      image.style.removeProperty("width");
    } else {
      image.classList.remove("is-fit");
      /* Real pixels via CSSOM, not a transform: the stage stays an
         ordinary scroll container and panning stays native scrolling. */
      image.style.setProperty("width", `${String(Math.round(this.naturalWidth * this.scale))}px`);
    }

    /* The same fraction of the new picture, moved back under the same
       pixel of the window. Written as a delta on the current scroll offset
       so the measurement never has to be converted out of client space,
       and left to the browser to clamp: an anchor near an edge asks to
       scroll past the end, and past the end is exactly where it should
       stop. */
    const after = image.getBoundingClientRect();
    stage.scrollLeft += after.left - stageBox.left + fx * after.width - (pointX - stageBox.left);
    stage.scrollTop += after.top - stageBox.top + fy * after.height - (pointY - stageBox.top);

    /* Updated only when the text actually changes: <output> is a live
       region, and a set navigation that lands on the same fit percentage
       must not speak a stale "Zoom 100%" over the position
       announcement. */
    const readout = format(this.text.zoomLevel, {
      percent: Math.round(this.scale * 100),
    });
    if (levelValue.textContent !== readout) levelValue.textContent = readout;

    /*
      aria-disabled rather than `disabled`, and the difference is the fix
      this port exists to make: `disabled` removes the button from the tab
      order, so zooming to the ceiling with the focused button dropped
      focus to <body>. aria-disabled announces the same state, keeps
      focus exactly where the reader put it, and the activation guard in
      onDialogClick makes the press an honest no-op.

      Fit is disabled by reaching its own target, which in the default
      contain mode is the same test as Zoom out — so the pair still
      functions as the second, non-numeric answer to "am I zoomed in": at
      rest both are off; the moment the picture grows both come on. A
      reader who does not parse "150%" still sees two controls appear.
    */
    this.setDisabled(zoomOut, this.scale <= this.fitScale + SCALE_EPS);
    this.setDisabled(fit, Math.abs(this.scale - this.fitTarget) < SCALE_EPS);
    this.setDisabled(zoomIn, this.scale >= this.maxScale - SCALE_EPS);
  }

  private setDisabled(button: HTMLButtonElement, disabled: boolean): void {
    button.setAttribute("aria-disabled", String(disabled));
  }

  /**
   * One press. Lands exactly on 1 when a step would cross it, so actual
   * size is always reachable with the buttons alone and not only from the
   * keyboard. A reader inspecting a screenshot wants one image pixel per
   * screen pixel, and a ladder that steps over it is a ladder that never
   * offers the rung they came for.
   */
  private zoomStep(direction: 1 | -1): void {
    const next = direction === 1 ? this.scale * this.step : this.scale / this.step;
    const crossesActualSize = (this.scale - 1) * (next - 1) < 0;

    this.scale = crossesActualSize ? 1 : Math.min(this.maxScale, Math.max(this.fitScale, next));
    this.applyScale();
  }

  /** THE CORE. Every mode, gesture, button, and key resolves to a scale
      and lands here; nothing can reach a scale a keyboard cannot. */
  private setScale(value: number, anchorX?: number, anchorY?: number): void {
    this.scale = Math.min(this.maxScale, Math.max(this.fitScale, value));
    this.applyScale(anchorX, anchorY);
  }

  /**
   * Fit and back, which is what a double click and a double tap both mean.
   * Out is always the whole image. In is actual size, except on a picture
   * small enough that fit ALREADY is actual size or larger, where 100%
   * would be a gesture that visibly does nothing — those get 200% instead,
   * so the gesture always moves.
   */
  private toggleZoom(anchorX?: number, anchorY?: number): void {
    const zoomedIn = this.scale > this.fitScale + SCALE_EPS;
    const target = zoomedIn ? this.fitScale : this.fitScale >= 1 ? Math.min(this.maxScale, 2) : 1;

    this.setScale(target, anchorX, anchorY);
  }

  /* -------------------------------------------------------------- input */

  private onDialogClick(event: MouseEvent): void {
    const target = event.target;
    const parts = this.parts;
    if (!(target instanceof Element) || parts === null) return;

    const button = target.closest<HTMLButtonElement>(".blocks-lightbox__button");

    if (button) {
      /* The aria-disabled activation guard: the state announced is the
         state enforced. Without this, an end-stop button would still be
         a live control wearing a disabled name. */
      if (button.getAttribute("aria-disabled") === "true") return;

      const act = button.dataset.act;

      if (act === "in") this.zoomStep(1);
      else if (act === "out") this.zoomStep(-1);
      else if (act === "fit") this.setScale(this.fitTarget);
      else if (act === "prev") this.navigate(-1);
      else if (act === "next") this.navigate(1);
      else parts.dialog.close();
      return;
    }

    /* Outside the picture closes. `dragged` is what stops a pan that
       ended on empty space from being read as a click on the backdrop. */
    if (this.dragged) {
      this.dragged = false;
      return;
    }

    if (target === parts.dialog || target === parts.stage) parts.dialog.close();
  }

  private onDialogKey(event: KeyboardEvent): void {
    /* Ctrl and Cmd with plus or minus is the browser's own zoom, and
       taking it would be taking a control the reader may need more than
       this one. */
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    switch (event.key) {
      case "+":
      case "=":
        this.zoomStep(1);
        break;
      case "-":
      case "_":
        this.zoomStep(-1);
        break;
      case "0":
        /* The fit key goes where the Fit button goes: the mode's target.
           The whole image stays reachable in every mode by zooming out —
           the floor is always the contain scale. */
        this.setScale(this.fitTarget);
        break;
      case "1":
        this.setScale(1);
        break;
      default:
        /* Arrows, Page keys, Home, End, and Escape all belong to the
           platform here: the stage is a real scroll container with focus
           on it, and <dialog> owns Escape. */
        return;
    }

    event.preventDefault();
  }

  /**
   * Wheel and trackpad pinch.
   *
   * A PINCH IS CTRL PLUS WHEEL — not a convention this file invented, it
   * is what every engine synthesises for a two-finger trackpad pinch, and
   * it is why ctrlKey is read here while onDialogKey deliberately hands
   * Ctrl and Cmd back to the browser: Ctrl with a KEY is browser zoom and
   * stays browser zoom; Ctrl with a WHEEL is a pinch and is what the
   * reader is asking this picture to do. A pinch zooms in BOTH wheel
   * modes, because a pinch is never an attempt to scroll.
   *
   * A PLAIN WHEEL only zooms in wheel="zoom" mode, only over the picture
   * itself (on the padding ring it is still native scrolling, which is
   * what keeps the promise that the stage is a real scroll container),
   * and only when it is not mostly sideways (a sideways wheel is a
   * two-finger pan in any engine that reports both axes). In
   * wheel="scroll" mode a plain wheel is never touched at all.
   */
  private onWheel(event: WheelEvent): void {
    const parts = this.parts;
    if (parts === null) return;

    const target = event.target;
    if (!(target instanceof Node) || !parts.stage.contains(target)) return;

    const pinch = event.ctrlKey;

    if (!pinch) {
      if (this.wheelMode === "scroll") return;
      if (target !== parts.image) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    }

    /* deltaMode 1 is lines and 2 is pages, which Firefox and some mice
       still report. A line is about one text line and a page about one
       view, so both convert to pixels rather than being treated as though
       they were. */
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? parts.stage.clientHeight : 1;

    event.preventDefault();
    this.setScale(
      this.scale * 2 ** ((-event.deltaY * unit) / WHEEL_RANGE),
      event.clientX,
      event.clientY,
    );
  }

  /* --- pointer panning, and the double tap ------------------------------ */

  private readonly onPointerMove = (event: PointerEvent): void => {
    const parts = this.parts;
    if (!this.dragging || parts === null) return;

    const dx = event.clientX - this.originX;
    const dy = event.clientY - this.originY;

    /* A few pixels of travel is a click with a shaky hand, not a pan.
       Below the threshold the release still closes the dialog if it
       landed on the backdrop. */
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) this.dragged = true;

    parts.stage.scrollLeft = this.scrollX - dx;
    parts.stage.scrollTop = this.scrollY - dy;
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const parts = this.parts;
    if (parts === null) return;

    this.dragging = false;
    parts.stage.classList.remove("is-dragging");

    if (parts.stage.hasPointerCapture(event.pointerId)) {
      parts.stage.releasePointerCapture(event.pointerId);
    }

    parts.stage.removeEventListener("pointermove", this.onPointerMove);
    parts.stage.removeEventListener("pointerup", this.onPointerUp);
    parts.stage.removeEventListener("pointercancel", this.onPointerUp);
  };

  private onPointerDown(event: PointerEvent): void {
    const parts = this.parts;
    if (parts === null) return;

    this.downX = event.clientX;
    this.downY = event.clientY;

    /*
      Mouse only, on purpose. Touch already pans by dragging, because the
      stage is a scroll container, and it already pinches, because nothing
      here has taken that gesture away. Re-implementing either would mean
      setting touch-action: none and then owing the platform an inertia
      model, a pinch model, and a two-finger rotation guard. A trackpad is
      a mouse pointer that scrolls, so it keeps both: two-finger scrolling
      from the platform and drag from here.
    */
    if (event.pointerType !== "mouse" || event.button !== 0) return;

    if (!stageHasRoomToPan(parts.stage)) return;

    this.dragging = true;
    this.dragged = false;
    this.originX = event.clientX;
    this.originY = event.clientY;
    this.scrollX = parts.stage.scrollLeft;
    this.scrollY = parts.stage.scrollTop;

    parts.stage.classList.add("is-dragging");
    parts.stage.setPointerCapture(event.pointerId);

    parts.stage.addEventListener("pointermove", this.onPointerMove);
    parts.stage.addEventListener("pointerup", this.onPointerUp);
    parts.stage.addEventListener("pointercancel", this.onPointerUp);
  }

  /**
   * Double tap, which the mouse gets from dblclick and touch has to be
   * given: dblclick is not dispatched for touch, so without this the
   * finger has the one gesture the mouse has that it does not. The
   * counting is only reached because the image sets touch-action:
   * manipulation, which takes the browser's own double-tap-to-zoom off
   * the picture and leaves panning and pinching exactly where they were —
   * the narrowest value that frees the gesture.
   *
   * Three things are not a tap and each is rejected: a secondary finger
   * (isPrimary), a release that travelled (a pan), and a release anywhere
   * but on the picture — the last is what keeps two taps on the backdrop
   * from being a zoom instead of the close they are.
   */
  private onStageTap(event: PointerEvent): void {
    const parts = this.parts;
    /* The mouse has dblclick, and the platform debounces it better than a
       timestamp comparison can. */
    if (event.pointerType === "mouse" || parts === null) return;

    const travelled =
      Math.abs(event.clientX - this.downX) > 10 || Math.abs(event.clientY - this.downY) > 10;

    if (!event.isPrimary || travelled || event.target !== parts.image) {
      this.tapTime = 0;
      return;
    }

    const quick = event.timeStamp - this.tapTime < TAP_WINDOW;
    const near =
      Math.abs(event.clientX - this.tapX) < 40 && Math.abs(event.clientY - this.tapY) < 40;

    if (quick && near) {
      this.tapTime = 0;
      this.toggleZoom(event.clientX, event.clientY);
      return;
    }

    this.tapTime = event.timeStamp;
    this.tapX = event.clientX;
    this.tapY = event.clientY;
  }

  /* ----------------------------------------------------------- teardown */

  /*
    The full inverse of connectedCallback plus every open() since:
    the dialog is closed FIRST (a modal left open across a navigation
    leaves the incoming page inert with nothing on screen able to release
    it) and leaves with this element's subtree; every figure this element
    enhanced and that is still in the document gets its served markup back
    — trigger unwrapped, picture back in the figure, ready mark lifted —
    so an element a router lifts out and re-inserts passes through
    served-complete and re-enhances cleanly. Figures the swap already
    discarded are left to the collector.
  */
  private teardown(): void {
    /* Deregistered FIRST, so that the successor computed below is the head of
       a list this element has already left. */
    const list = connectedInstances();
    const wasOwner = list[0] === this;
    const index = list.indexOf(this);
    if (index >= 0) list.splice(index, 1);

    /* Belt to onClose's braces: the dialog's close event is fired from a
       queued task, so this must not rely on it having run. Removing a
       listener that is not attached is the platform's own no-op. */
    window.removeEventListener("resize", this.onWindowResize);

    if (this.announceTimer !== null) {
      clearTimeout(this.announceTimer);
      this.announceTimer = null;
    }

    if (this.parts !== null) {
      this.parts.dialog.close();
      this.parts.dialog.remove();
      this.parts = null;
    }

    for (const record of this.records) {
      if (record.button.isConnected) {
        record.button.replaceWith(record.wrapped);
      }
      record.figure.removeAttribute(FIGURE_READY);
    }
    this.records = [];

    this.setFigures = [];
    this.opener = null;
    this.currentTrigger = null;
    this.lastAnnounced = "";

    this.removeAttribute("data-blocks-ready");

    /*
      HAND THE PAGE BACK rather than dropping it. Every figure above has just
      lost its trigger and its ready mark, and nothing re-enhances on its own
      (refresh() is only ever called by a consumer). Before this, removing the
      first of two <blocks-lightbox> elements stripped zoom from the whole
      document while the second went on reporting data-blocks-ready — a
      component that reads as attached and does nothing. The successor picks
      up exactly the figures this element released.
    */
    if (wasOwner) list[0]?.refresh();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-lightbox": BlocksLightbox;
  }
}

/*
  Guarded, because an Astro component's <script> and a page template's
  runtime import can both pull this module into one page — and duplicate
  bundles can each carry a copy — while customElements.define throws on a
  second registration of the same name. First registrant wins; the id
  sequence above is shared through the window registry either way. Off the
  DOM there is no customElements and nothing to define.

  This module is consumed by BARE IMPORT for this side effect, so it MUST
  be listed in @blocks-md/core's `sideEffects` (DECISIONS.md entry 9) — an
  optimizing bundler would otherwise drop the import and every zoomable
  figure would ship as a plain figure with no error anywhere.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksLightbox);
  }
}

export default BlocksLightbox;
