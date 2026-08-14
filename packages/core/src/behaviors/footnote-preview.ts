/**
 * blocks — footnote-preview behavior.
 *
 * The sidenote, relocated. This behavior upgrades the footnote markup that
 * remark-gfm (and Astro's native `.md` pipeline, which implements the same GFM
 * extension) already emits. It renders nothing at import time and nothing at
 * init time: every visible part of the feature is created at the moment it is
 * first needed. That is what makes the no-JavaScript answer honest — with the
 * script blocked there is no panel, no attribute doing nothing, and no
 * trigger, because none of them were ever in the HTML. What is left is a
 * footnote reference that is a link to a note, and a note with a link back,
 * which is the entire feature working.
 *
 * WHAT IT DOES, in two independent passes:
 *
 * 1. THE NAMING PASS. Both GFM pipelines emit a reference whose accessible
 *    name is the bare number:
 *
 *      <a href="#user-content-fn-1" id="user-content-fnref-1"
 *         data-footnote-ref aria-describedby="footnote-label">1</a>
 *
 *    A screen reader announcing "1, link" has told the reader nothing. The
 *    description points at the generated "Footnotes" heading, which recovers
 *    some of it, but only in the modes that read descriptions. The fix is a
 *    real name. The source system set `aria-label="Footnote 1"`; here the
 *    name is document text instead — a visually hidden span inside the link —
 *    because text survives machine translation and composes into accessible
 *    names, where an aria-label is invisible to both (conventions §5). The
 *    visible label ("1") remains the whole of the visible text, so the name
 *    contains it and WCAG 2.5.3 (Label in Name) is satisfied. The generated
 *    description is dropped at the same time: keeping it would announce
 *    "Footnote 1, Footnotes".
 *
 *    This pass runs even when the Popover API is absent and the panel is
 *    never offered. That does not violate the "names are rewritten only after
 *    the intercept is attached" invariant (conventions §1): the new name
 *    describes what the link already is — a link to footnote 1 — not a
 *    behavior. It cannot outlive anything, because it promises nothing.
 *
 * 2. THE PANEL. Hovering or focusing a reference opens a small top-layer
 *    panel containing a copy of the note. A popover paints in the TOP LAYER,
 *    above every stacking context and outside every ancestor's overflow,
 *    which means the panel cannot collide with a sticky side rail and cannot
 *    be clipped by the `overflow-x: auto` a prose stylesheet puts on a wide
 *    table. The collision is not avoided by measurement, it is impossible by
 *    construction, and that is a stronger guarantee than a breakpoint.
 *
 * THE PANEL IS HIDDEN FROM ASSISTIVE TECHNOLOGY AND STILL HIT-TESTABLE, which
 * is a narrower thing than it sounds and took a measurement to get right. It
 * duplicates a note the reference already links to, so putting it in the
 * accessibility tree would announce the same sentence twice. `inert` says
 * exactly that and takes the tab order with it, and it is the wrong tool: an
 * inert subtree is NOT hit-testable, so the pointer can never reach the panel
 * and the note vanishes at the exact moment the reader moves toward it. The
 * source system verified this in a browser: with `inert` set,
 * `elementFromPoint` at the panel's own centre returned the article
 * underneath it. What is used instead is `aria-hidden` plus a clone whose
 * links have had their `href` removed, so nothing inside the hidden subtree
 * can take focus — this is never the aria-hidden-container-with-focusable-
 * children mistake.
 *
 * A keyboard or screen reader user is not being offered less. The reference
 * is a real link to the real note, and the note has a real link back; the
 * panel is a convenience for people who can see it, and it is never the only
 * way to a note. (WCAG 1.4.13: the panel is dismissible — Escape — without
 * moving the pointer or focus; hoverable — the grace timer lets the pointer
 * cross the gap and the panel cancels the close when entered; persistent — it
 * stays until hover/focus leaves or the reader dismisses it.)
 *
 * KIT-SPECIFIC FIXES over the source implementation, each invisible in a
 * diff of the happy path:
 *
 * - The source bound its markup pass to `astro:page-load` only, which never
 *   fires on a page without Astro's ClientRouter — the naming pass silently
 *   never ran on router-less sites. Here the pass runs through onPageLoad
 *   (shared.ts), which handles both.
 * - The source called `showPopover()` unconditionally. Per the HTML spec
 *   ("check popover validity") that throws InvalidStateError when the
 *   popover is already showing, which is exactly the state a pointer
 *   travelling panel → reference re-enters it in. show() now treats
 *   re-entry of the active reference as a hold and only calls showPopover()
 *   when the panel is not already open.
 * - Module-scoped state meant a second copy of the bundle (site bundle plus
 *   island bundle) would double-bind the document listeners. State lives in
 *   windowRegistry now, so every copy resolves the same singleton.
 * - A viewport resize while the panel was open let it drift away from its
 *   reference (the same failure the scroll listener exists to prevent).
 *   Resize now closes it too.
 * - The capture-phase scroll listener also caught the panel's OWN internal
 *   scroll, closing a long note at the first wheel tick over it. Scrolls
 *   originating inside the panel are now exempt — see onScroll.
 * - All human-readable strings are options with English defaults
 *   (conventions §6); the source hardcoded "Footnote " and "Note ".
 */

import { onPageLoad, windowRegistry } from "./shared.ts";

/** References the pipeline emitted. Nothing else is touched. */
const REFERENCE = "a[data-footnote-ref]";

/**
 * Set once a reference has been named (and once a note section has been
 * stamped with its theming parts), so neither a view-transition swap nor a
 * duplicate bundle can re-run the work (conventions §1: enhancement gates on
 * the ready attribute).
 */
const READY = "data-blocks-ready";

/**
 * Every human-readable string the behavior can produce. English defaults;
 * override any subset through {@link FootnotePreviewOptions.strings}
 * (conventions §6 — no hardcoded UI strings in behaviors).
 */
export interface FootnotePreviewStrings {
  /**
   * Visually hidden text inserted into each reference BEFORE the visible
   * number, so "1" announces as "Footnote 1". Document text rather than an
   * aria-label so it survives machine translation. Include any trailing
   * space yourself — the default is `"Footnote "`.
   */
  referencePrefix: string;
  /**
   * Visually hidden text inserted AFTER the visible number. Empty by
   * default; exists so languages that postfix the noun ("1 Fußnote" shapes)
   * can express themselves without a word-order fight.
   */
  referenceSuffix: string;
  /**
   * The caption at the top of the preview panel, e.g. "Note 1", so a panel
   * that has been open across two references is never ambiguous about which
   * note it is showing. Visual-only: the panel is aria-hidden.
   *
   * @param marker The visible reference text, usually the generated number.
   */
  panelIndex: (marker: string) => string;
}

export interface FootnotePreviewOptions {
  strings?: Partial<FootnotePreviewStrings>;
  /**
   * Distance in px between the reference and the panel. Small enough that
   * the pointer crosses it before the close timer runs — though the timer is
   * what actually guarantees that, not this number. Default 8.
   */
  gap?: number;
  /** Clearance in px kept between the panel and the viewport edge. Default 8. */
  edge?: number;
  /**
   * Grace period in ms before a pointer leaving the reference closes the
   * panel. This is the whole of the "does not vanish when the pointer
   * crosses the gap" requirement: the panel cancels this timer when the
   * pointer enters it, so the only way to run it out is to actually leave
   * both. Default 180.
   */
  grace?: number;
  /**
   * Class applied to the injected hidden name spans. The default is the
   * kit's own utility from base.css; the component stylesheet also restates
   * the hidden treatment on the span's data-blocks-part, so the name stays
   * visually hidden even under partial adoption of the core styles.
   */
  visuallyHiddenClass?: string;
}

interface Resolved {
  gap: number;
  edge: number;
  grace: number;
  visuallyHiddenClass: string;
  strings: FootnotePreviewStrings;
}

interface Panel {
  root: HTMLElement;
  index: HTMLElement;
  body: HTMLElement;
}

interface State {
  config: Resolved;
  /** Built once per document, on first open; null until then. */
  panel: Panel | null;
  /** The reference the panel is currently showing, or null when closed. */
  active: HTMLAnchorElement | null;
  /**
   * Set by Escape. Stops focus that never moved from re-opening what the
   * reader just dismissed. Cleared as soon as a different reference is
   * involved.
   */
  dismissed: HTMLAnchorElement | null;
  closeTimer: number;
}

function resolve(options: FootnotePreviewOptions): Resolved {
  const strings = options.strings ?? {};
  return {
    gap: options.gap ?? 8,
    edge: options.edge ?? 8,
    grace: options.grace ?? 180,
    visuallyHiddenClass: options.visuallyHiddenClass ?? "blocks-visually-hidden",
    strings: {
      referencePrefix: strings.referencePrefix ?? "Footnote ",
      referenceSuffix: strings.referenceSuffix ?? "",
      panelIndex: strings.panelIndex ?? ((marker: string) => `Note ${marker}`),
    },
  };
}

/* --------------------------------------------------------------------------
   THE PANEL

   Built once per document, on the first open, and appended to <body>. A page
   whose references nobody hovered or focused carries no panel markup at all.
   -------------------------------------------------------------------------- */

function build(state: State): Panel {
  const root = document.createElement("div");
  root.className = "blocks-footnote-peek";
  root.setAttribute("data-blocks-part", "footnote-preview-panel");
  root.popover = "manual";

  /*
    `manual` rather than `auto`, and the trade is deliberate.

    An auto popover brings light dismiss and Escape from the platform, and
    also brings a rule that showing one closes every other auto popover in
    the document. It is also closed by the platform on a pointerdown
    anywhere, including on the reference that is trying to open it, which
    turns a click on a footnote number into a race. `manual` means this file
    owns show and hide completely: Escape, scroll, and outside clicks are all
    handled below, and each of them is a listener rather than a platform
    default, which is also what makes them verifiable in a test harness.
  */

  /*
    Out of the accessibility tree, and NOT inert — see the header comment for
    the measurement that decided this. aria-hidden is only safe because
    show() strips everything focusable out of the clone: an anchor with no
    href is neither focusable nor a link.
  */
  root.setAttribute("aria-hidden", "true");

  const index = document.createElement("span");
  index.className = "blocks-footnote-peek__index";
  index.setAttribute("data-blocks-part", "footnote-preview-panel-index");

  const body = document.createElement("div");
  body.className = "blocks-footnote-peek__body";
  body.setAttribute("data-blocks-part", "footnote-preview-panel-body");

  root.append(index, body);
  document.body.append(root);

  root.addEventListener("pointerenter", () => hold(state));
  root.addEventListener("pointerleave", () => release(state));

  return { root, index, body };
}

/* --------------------------------------------------------------------------
   OPENING AND CLOSING
   -------------------------------------------------------------------------- */

function noteFor(reference: HTMLAnchorElement): HTMLElement | null {
  const href = reference.getAttribute("href") ?? "";
  if (!href.startsWith("#")) return null;

  /* Decoded rather than passed through. A footnote id is whatever the author
     typed, so an accented or CJK id arrives here percent-encoded and would
     not match the element it points at. */
  let id = href.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    /* A malformed escape means this is not an id the pipeline wrote. Fall
       through with the raw string and let getElementById fail honestly. */
  }

  return document.getElementById(id);
}

/**
 * The visible reference text — usually the generated number. The naming pass
 * stores it before injecting the hidden name spans, because after injection
 * `textContent` would read "Footnote 1" rather than "1". A reference that
 * reaches here un-enhanced (injected into the page between page-load events)
 * has no spans yet, so its raw text is still the marker.
 */
function markerOf(reference: HTMLAnchorElement): string {
  return reference.dataset.blocksFootnoteMarker ?? reference.textContent?.trim() ?? "";
}

function show(state: State, reference: HTMLAnchorElement): void {
  /* Re-entry of the active reference (pointer travelling panel → reference,
     or focus returning) is a hold, not a re-open: calling showPopover() on a
     popover that is already showing throws InvalidStateError per spec. */
  if (
    state.active === reference &&
    state.panel !== null &&
    state.panel.root.matches(":popover-open")
  ) {
    hold(state);
    return;
  }

  const note = noteFor(reference);
  if (!note) return;

  state.panel ??= build(state);
  window.clearTimeout(state.closeTimer);

  /*
    A clone, stripped of the things that must not be duplicated.

    Every id is removed because the note carries one and a second element
    with it in the document would make the reference's own href ambiguous.
    Backrefs are removed because a link home is meaningless in a panel that
    is already anchored to the place it would send you.
  */
  const copy = note.cloneNode(true) as HTMLElement;
  for (const back of copy.querySelectorAll("[data-footnote-backref]")) back.remove();
  for (const node of [copy, ...copy.querySelectorAll("[id]")]) node.removeAttribute("id");

  /*
    Links become plain text.

    This is what makes the panel's aria-hidden honest: an <a> with no href is
    not focusable and is not a link, so the hidden subtree contains nothing
    the keyboard can land on and nothing a screen reader would have offered.
    It is also the truthful rendering. A preview is somewhere a reader looks,
    not somewhere they act, and a second copy of a link that scrolls the page
    out from under a floating panel is a worse offer than no link at all. The
    note in the list is one keypress away and its links work there.

    tabindex and form controls are hardening beyond the source: GFM footnote
    definitions accept arbitrary markdown, so a consumer's note could carry
    focusable content the source site's authoring guards happened to forbid.
  */
  for (const link of copy.querySelectorAll("a[href]")) link.removeAttribute("href");
  for (const stop of copy.querySelectorAll("[tabindex]")) stop.removeAttribute("tabindex");
  for (const control of copy.querySelectorAll<HTMLElement>("button, input, select, textarea")) {
    control.setAttribute("disabled", "");
  }

  state.panel.body.replaceChildren(...copy.childNodes);
  state.panel.index.textContent = state.config.strings.panelIndex(markerOf(reference));

  /* Shown before it is placed. The panel has no size until it is in the top
     layer, and position is not animated, so nothing is painted at the wrong
     coordinates: layout runs synchronously and the frame is composited once.
     Guarded, because the panel may already be open on a different reference
     — the content swap above is the whole of that transition. */
  if (!state.panel.root.matches(":popover-open")) state.panel.root.showPopover();
  place(state, reference);

  state.active = reference;
}

function hide(state: State): void {
  window.clearTimeout(state.closeTimer);
  state.active = null;
  /* Tolerated rather than guarded: hidePopover throws on an element that is
     not showing, and the panel can be closed by more than one path. */
  if (state.panel?.root.isConnected && state.panel.root.matches(":popover-open")) {
    state.panel.root.hidePopover();
  }
}

function hold(state: State): void {
  window.clearTimeout(state.closeTimer);
}

function release(state: State): void {
  window.clearTimeout(state.closeTimer);
  state.closeTimer = window.setTimeout(() => hide(state), state.config.grace);
}

/**
 * Puts the panel under its reference, or above it when there is no room.
 *
 * Viewport coordinates throughout, because the panel is `position: fixed`.
 * Written with setProperty rather than a style attribute because a hashed
 * `style-src` CSP disables inline style attributes and does not touch the
 * CSSOM. The viewport is measured from documentElement.clientWidth/Height —
 * window.inner* includes a classic scrollbar, and pinning against it would
 * let the panel slide up to a scrollbar's width under the bar.
 *
 * THE PANEL HANGS FROM THE REFERENCE'S INLINE START, which is its left edge
 * in a left-to-right passage and its RIGHT edge in a right-to-left one. The
 * physical `left` stays physical, because a `position: fixed` box is placed
 * in physical coordinates whatever the writing direction is; what direction
 * changes is which edge of the anchor the panel is lined up with. Aligning
 * the left edge in both would hang an RTL panel off the far end of the word
 * it belongs to, and — for a reference near the right of the viewport — push
 * it into the clamp instead of under its own note.
 *
 * The direction is read from the REFERENCE at the moment of placement, never
 * cached and never from the document (conventions §11.2): footnotes are
 * exactly the content that gets quoted in another language, and this
 * behaviour enhances every reference in the document from one place.
 */
function place(state: State, reference: HTMLAnchorElement): void {
  if (!state.panel) return;
  const { gap, edge } = state.config;

  const anchor = reference.getBoundingClientRect();
  const box = state.panel.root.getBoundingClientRect();
  const viewWidth = document.documentElement.clientWidth || window.innerWidth;
  const viewHeight = document.documentElement.clientHeight || window.innerHeight;

  const rtl = getComputedStyle(reference).direction === "rtl";
  const wanted = rtl ? anchor.right - box.width : anchor.left;
  const left = Math.max(edge, Math.min(wanted, viewWidth - box.width - edge));

  const below = anchor.bottom + gap;
  const above = anchor.top - gap - box.height;

  /* Below by default, because that is the direction a reader is already
     travelling. Above only when below would push it off screen and above
     genuinely fits; when neither does, it is pinned inside the bottom edge
     rather than allowed to hang off it. */
  let top = below;
  if (below + box.height > viewHeight - edge) {
    top = above >= edge ? above : Math.max(edge, viewHeight - box.height - edge);
  }

  state.panel.root.style.setProperty("left", `${Math.round(left)}px`);
  state.panel.root.style.setProperty("top", `${Math.round(top)}px`);
}

/* --------------------------------------------------------------------------
   INPUT

   Delegated from the document, so references added by a view transition need
   no rebinding and there is one listener per event rather than one per note.
   -------------------------------------------------------------------------- */

function referenceFrom(target: EventTarget | null): HTMLAnchorElement | null {
  if (!(target instanceof Element)) return null;
  return target.closest<HTMLAnchorElement>(REFERENCE);
}

function onPointerOver(state: State, event: PointerEvent): void {
  /* Touch raises a pointerover immediately before the click that follows
     it. Opening on that would put a panel over the note the reader is about
     to be taken to, so on touch the link simply behaves as a link. */
  if (event.pointerType === "touch") return;

  const reference = referenceFrom(event.target);
  if (!reference) return;

  state.dismissed = null;
  show(state, reference);
}

function onPointerOut(state: State, event: PointerEvent): void {
  if (event.pointerType === "touch") return;
  if (!referenceFrom(event.target)) return;

  release(state);
}

function onFocusIn(state: State, event: FocusEvent): void {
  const reference = referenceFrom(event.target);

  if (!reference) {
    /* Focus moved to something that is not a reference. Whatever was open
       belongs to the element that no longer has focus. */
    if (state.active) release(state);
    return;
  }

  /* Escape suppresses only the reference it was pressed on, and only until
     focus goes somewhere else and comes back. */
  if (state.dismissed === reference) return;

  state.dismissed = null;
  show(state, reference);
}

function onKeyDown(state: State, event: KeyboardEvent): void {
  if (event.key !== "Escape" || !state.active) return;

  /*
    Handled here rather than left to the platform, which is the reason this
    is a `manual` popover. It also means the behaviour is driven by a
    listener that a synthetic KeyboardEvent can reach, so it is testable
    without a real keypress.

    Not preventDefault'd: Escape may mean something to an outer control too,
    and stopping it here would be taking a key this component does not own.
  */
  state.dismissed = state.active;
  hide(state);
}

/* A fixed panel does not travel with the text it is anchored to, so any
   scroll closes it rather than letting it drift away from its reference.
   Capturing, because the scroll may be inside a nested scroll container (a
   table wrapper) rather than on the document. Passive, because nothing here
   cancels it.

   EXCEPT the panel's own scroll. The panel scrolls internally when a note is
   taller than its max-block-size, and the capture listener sees that scroll
   too — the source implementation closed the panel here, which made a long
   note vanish at the first wheel tick over it, defeating the overflow that
   exists precisely so long notes stay readable. Scrolling inside the panel
   moves nothing the panel is anchored to, so it is exempt. */
function onScroll(state: State, event: Event): void {
  if (!state.active) return;
  if (state.panel && event.target instanceof Node && state.panel.root.contains(event.target)) {
    return;
  }
  hide(state);
}

/* A resize moves the reference for the same reason a document scroll does,
   so it closes the panel too (the source let the panel drift instead). */
function onResize(state: State): void {
  if (state.active) hide(state);
}

function onPointerDown(state: State, event: PointerEvent): void {
  if (!state.active) return;
  if (referenceFrom(event.target)) return;
  if (state.panel && event.target instanceof Node && state.panel.root.contains(event.target)) {
    return;
  }

  hide(state);
}

/* --------------------------------------------------------------------------
   ENHANCEMENT
   -------------------------------------------------------------------------- */

function hiddenSpan(text: string, className: string): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = className;
  span.setAttribute("data-blocks-part", "footnote-preview-ref-label");
  span.textContent = text;
  return span;
}

/**
 * The markup pass: name every reference and stamp `data-blocks-part` on
 * every pipeline-emitted element a themer might target (conventions §5).
 * The component CSS deliberately does NOT select these parts — it selects
 * the GFM attributes, which exist without JavaScript — so the stamps are a
 * theming contract, not a rendering dependency.
 *
 * Idempotent by the ready attribute, never by module state: with a client
 * router present this runs once immediately and again after every swap, and
 * a second bundle copy may run it too.
 */
function enhance(state: State): void {
  const { strings, visuallyHiddenClass } = state.config;

  for (const reference of document.querySelectorAll<HTMLAnchorElement>(REFERENCE)) {
    if (reference.hasAttribute(READY)) continue;

    reference.setAttribute("data-blocks-part", "footnote-preview-ref");

    const marker = reference.textContent?.trim() ?? "";
    if (marker) {
      /* Stored before the spans go in — markerOf() explains why. */
      reference.dataset.blocksFootnoteMarker = marker;

      /*
        "Footnote 1" rather than "1", as document text. The visible label is
        the number, the number is contained in the new name, and WCAG 2.5.3
        is satisfied. The generated aria-describedby is dropped at the same
        time: it pointed at the "Footnotes" heading purely to give the bare
        number some context, and keeping it now would announce
        "Footnote 1, Footnotes".
      */
      if (strings.referencePrefix) {
        reference.prepend(hiddenSpan(strings.referencePrefix, visuallyHiddenClass));
      }
      if (strings.referenceSuffix) {
        reference.append(hiddenSpan(strings.referenceSuffix, visuallyHiddenClass));
      }
      reference.removeAttribute("aria-describedby");
    }

    reference.setAttribute(READY, "true");
  }

  for (const section of document.querySelectorAll<HTMLElement>("section[data-footnotes]")) {
    if (section.hasAttribute(READY)) continue;

    section.setAttribute("data-blocks-part", "footnote-preview-notes");
    section
      .querySelector(":scope > h2")
      ?.setAttribute("data-blocks-part", "footnote-preview-label");
    for (const list of section.querySelectorAll(":scope > ol")) {
      list.setAttribute("data-blocks-part", "footnote-preview-list");
    }
    for (const item of section.querySelectorAll("li[id]")) {
      item.setAttribute("data-blocks-part", "footnote-preview-note");
    }
    for (const back of section.querySelectorAll("[data-footnote-backref]")) {
      back.setAttribute("data-blocks-part", "footnote-preview-backref");
    }

    section.setAttribute(READY, "true");
  }
}

/* --------------------------------------------------------------------------
   INSTALL
   -------------------------------------------------------------------------- */

function install(state: State): void {
  /*
    The one hard requirement. Without the Popover API there is no top layer
    to put the panel in, and a positioned div would be clipped by the first
    ancestor with overflow. Rather than ship a worse second implementation,
    the preview is simply not offered and the footnotes behave exactly as
    they do with the script blocked. The naming pass still runs — it is
    plain attribute work that has nothing to do with the panel.
  */
  if (!("popover" in HTMLElement.prototype)) return;

  document.addEventListener("pointerover", (event) => onPointerOver(state, event));
  document.addEventListener("pointerout", (event) => onPointerOut(state, event));
  document.addEventListener("focusin", (event) => onFocusIn(state, event));
  document.addEventListener("keydown", (event) => onKeyDown(state, event));
  document.addEventListener("pointerdown", (event) => onPointerDown(state, event));
  window.addEventListener("scroll", (event) => onScroll(state, event), {
    passive: true,
    capture: true,
  });
  window.addEventListener("resize", () => onResize(state));

  /* The panel lives in <body>, which a view transition replaces, so the
     reference has to go with it. Closing first matters: a popover left in
     the top layer across a navigation would paint over the incoming page.
     Installed unconditionally for the same reason onPageLoad's listener is
     (shared.ts): there is no feature-detect for a custom event name, and an
     idle listener costs nothing on router-less pages. */
  document.addEventListener("astro:before-swap", () => {
    hide(state);
    state.panel?.root.remove();
    state.panel = null;
    state.dismissed = null;
  });
}

/**
 * Enhance GFM footnotes: accessible reference names plus a top-layer
 * hover/focus preview panel.
 *
 * There is deliberately no root element and no custom element class: the
 * component renders nothing, footnote references live anywhere in the prose,
 * and all input is delegated from the document — so the init-function shape
 * of conventions §7 is used with the document as the implicit root.
 *
 * Idempotent and duplicate-bundle-safe: state lives in a window-keyed
 * registry, so the first call (from whichever bundle copy) installs the
 * listeners and later calls only re-run the markup pass. Options are
 * therefore first-call-wins — pass `strings` where you first init.
 *
 * Server-side this is a no-op.
 */
export default function footnotePreview(options: FootnotePreviewOptions = {}): void {
  if (typeof document === "undefined") return;

  /* Namespaced, like every other registry key in the kit (conventions §5).
     The registry root is a `Symbol.for()` entry shared with anything that
     resolves the same symbol, so a bare `"footnote-preview"` was the one key
     a future module could collide with — and the collision would silently
     hand the newcomer this `State` and make the call below return early
     believing the listeners were installed. */
  const registry = windowRegistry<string, State>("blocks-footnote-preview/state");
  const existing = registry.get("state");
  if (existing) {
    /* Another copy (or an earlier call) already owns the listeners and the
       page-load hook. Refresh the markup pass for anything new and stop. */
    enhance(existing);
    return;
  }

  const state: State = {
    config: resolve(options),
    panel: null,
    active: null,
    dismissed: null,
    closeTimer: 0,
  };
  registry.set("state", state);

  install(state);
  onPageLoad(() => enhance(state));
}
