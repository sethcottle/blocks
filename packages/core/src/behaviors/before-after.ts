/*
  The behaviour behind <blocks-before-after>: two states of one image
  superimposed, with a divider the reader moves.

  THE CONTROL IS A REAL <input type="range">, and that is the single decision
  the rest of the component is built around. Not a div with pointer handlers.
  A range input already has arrow keys, Home, End, PageUp and PageDown; a
  value every screen reader announces, with aria-valuetext as the hook for
  saying something better than a number; touch dragging, including
  press-and-drag begun anywhere on the control; a name from a real <label>
  and a focus ring from the browser; and a value that survives a form
  restore, a bfcache restore, and a reload. Every hand-rolled divider has to
  reimplement all of that, and reimplements most of it badly. The input is
  stretched over the whole picture by the stylesheet, with a transparent
  track and a transparent full-height thumb, so pressing or dragging anywhere
  on the image is the browser's own range behaviour — there is NO pointer
  handling in this file, and that is a load-bearing absence rather than an
  economy.

  THREE JOBS, and deliberately no fourth. This script reveals the control
  (served with the `hidden` attribute so a slider that does nothing is out of
  the layout AND out of the accessibility tree), publishes the input's value
  to the stylesheet as a unitless 0-to-1 custom property, and keeps
  aria-valuetext and the visible readout in step with that value. There is no
  transition to schedule and no animation frame to wait for: an `input` event
  sets `--blocks-ba-t` and the clip follows in the same frame, which is what
  makes the divider track a finger instead of trailing it. The divider's
  position IS the component's state, so it is exempt from
  --blocks-motion-scale by conventions §3's own rule — reduced motion removes
  travel, never state — and there is nothing here for prefers-reduced-motion
  to reduce.

  A CUSTOM ELEMENT, not a querySelectorAll loop at module scope. The source
  this was ported from initialised with a module-scope loop, which a
  view-transition router (Astro's <ClientRouter />) defeats silently: the
  module runs once per document, the router swaps the body without reloading,
  and every comparison on the second page stays in its stacked fallback.
  connectedCallback fires on whatever a swap inserts, every time, so the
  platform's own upgrade machinery is the re-init mechanism — onPageLoad()
  from ./shared is deliberately unused, the same argument recorded for
  <blocks-tabs> (DECISIONS.md entry 8). disconnectedCallback is the full
  inverse: listeners released, the control re-hidden, every stamped attribute
  lifted, so an element a router lifts out and re-inserts passes through
  served-complete and re-enhances cleanly.

  THE SERVED DOCUMENT IS COMPLETE WITHOUT THIS FILE (conventions §1): the two
  pictures stacked, each with its state's name, captions below — the same
  markup a page of two stacked figures would carry, rendered by the same
  stylesheet. Every bail-out below leaves exactly that, which is why
  strictness is affordable: refusing to upgrade costs a comparison, upgrading
  anyway would cost an unnamed slider.

  ORIENTATION. The default divider travels inline (left/right; right/left in
  RTL, because the range input itself follows document directionality and the
  stylesheet flips the clip with :dir()). `orientation="vertical"` on the
  root makes the divider travel block-wise (top/bottom): the stylesheet gives
  the range `writing-mode: vertical-lr`, so the PLATFORM turns it into a
  vertical slider — pointer drags map to the vertical axis and the arrow keys
  follow the visual orientation, with no key handling here — and this file
  only mirrors the fact for AT by setting `aria-orientation="vertical"` on
  the range when the markup has not already. Engines that have not shipped
  vertical range writing (pre-2024) degrade to horizontal key semantics on a
  vertical picture; the value, the valuetext, and the divider stay correct.

  THE VALUE IS SPOKEN AS THE SPLIT IT IS. The two ends are named rather than
  counted — "Before only" is the fact worth announcing when the reader is
  looking at one whole state; "0%" is true and useless. In between, both
  shares are given, because a divider is a split and a single percentage only
  describes half of one. The grammar lives in the strings object below as
  whole templates ({afterShare}% {after}, {beforeShare}% {before}), so a
  translator reorders words, not concatenation — the source hardcoded this
  grammar in template literals, which locked every language into English word
  order (conventions §6). The state names themselves are read from the
  document: the badge elements' own text, RE-READ ON EVERY PAINT — in-browser
  machine translation (the very scenario conventions §5 cites for preferring
  document text) mutates the badges' text nodes after connect and translates
  no ARIA attribute, so a connect-time snapshot would announce stale
  pre-translation names forever. Two textContent reads per input event is the
  entire cost. A translated document therefore produces a translated
  announcement with no extra wiring, and the strings object's
  `before`/`after` entries are only the fallback for markup with no badges.
*/

import { windowRegistry } from "./shared";

const TAG_NAME = "blocks-before-after";

/* ==========================================================================
   STRINGS (conventions §6)

   Flat templates with {placeholders} rather than functions, so the whole
   surface survives a JSON round-trip through the `strings` attribute.
   ========================================================================== */

export interface BeforeAfterStrings {
  /** Fallback name of the first state, used only when the served markup has
      no before-badge to read the document's own word from. */
  before: string;
  /** Fallback name of the second state (see `before`). */
  after: string;
  /** Spoken at the range's minimum — the reader is looking at one whole
      state, and that is the fact worth announcing. {before} {after} */
  onlyBefore: string;
  /** Spoken at the range's maximum. {before} {after} */
  onlyAfter: string;
  /** Spoken between the ends: both shares, because a divider is a split and
      a single percentage only describes half of one.
      {afterShare} {beforeShare} {before} {after} */
  split: string;
  /** The visible (aria-hidden) percentage readout. {value} */
  readout: string;
}

export const defaultBeforeAfterStrings: BeforeAfterStrings = {
  before: "Before",
  after: "After",
  onlyBefore: "{before} only",
  onlyAfter: "{after} only",
  split: "{afterShare}% {after}, {beforeShare}% {before}",
  readout: "{value}%",
};

/*
  The one legal way to merge string layers, shared by this behaviour and the
  Astro skin (which uses the same defaults to render the SERVED
  aria-valuetext, so the first announcement is already the useful one). A
  plain spread would let an explicit `{ split: undefined }` — which
  Partial<BeforeAfterStrings> permits, and which conditional object building
  produces naturally — clobber a default and speak "undefined" where a
  description should be. Only present string values on known keys override;
  later layers win.
*/
export function mergeBeforeAfterStrings(
  ...layers: Array<Partial<BeforeAfterStrings> | null | undefined>
): BeforeAfterStrings {
  const merged: BeforeAfterStrings = { ...defaultBeforeAfterStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultBeforeAfterStrings) bag[key] = value;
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
 * The spoken value, exported so the Astro skin renders the SERVED
 * aria-valuetext with the same grammar this behaviour repaints with — one
 * implementation, no drift, and no window in which a screen reader hears a
 * bare number.
 *
 * @param value  The range's current value.
 * @param labels The two states' names (the document's own words).
 * @param text   A COMPLETE strings object (merge partials first).
 * @param min    The range's minimum (default 0).
 * @param max    The range's maximum (default 100).
 */
export function beforeAfterValueText(
  value: number,
  labels: { before: string; after: string },
  text: BeforeAfterStrings,
  min = 0,
  max = 100,
): string {
  const names = { before: labels.before, after: labels.after };
  if (value <= min) return format(text.onlyBefore, names);
  if (value >= max) return format(text.onlyAfter, names);
  const afterShare = Math.round(((value - min) / (max - min)) * 100);
  return format(text.split, {
    ...names,
    afterShare,
    beforeShare: 100 - afterShare,
  });
}

/**
 * The visible (aria-hidden) percentage readout, exported for the same reason
 * as {@link beforeAfterValueText}: the skin renders the served readout with
 * the exact template the runtime repaints with.
 *
 * @param share The after-state's share, 0–100.
 * @param text  A COMPLETE strings object (merge partials first).
 */
export function beforeAfterReadout(share: number, text: BeforeAfterStrings): string {
  return format(text.readout, { value: Math.round(share) });
}

/** Forgiving parse of the `strings` JSON attribute: a malformed value gets
    the defaults plus a console note, never a broken widget. */
function parseStrings(raw: string | null): Partial<BeforeAfterStrings> {
  if (raw === null || raw.trim() === "") return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") out[key] = value;
      }
      return out as Partial<BeforeAfterStrings>;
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
  A counter for repairing hand-written markup that omitted the label/range id
  pair — the skin always renders one. Keyed on window through windowRegistry
  rather than held in module scope (conventions §5): two copies of core can
  share one page (a site bundle plus an island bundle, or two majors during a
  migration), and the sequence must stay single no matter which copy is
  asked, or a future second registrant could mint an id the first already
  spent.
*/
const idSequence = windowRegistry<string, number>("blocks-before-after/id-sequence");

function nextId(): string {
  const next = (idSequence.get("next") ?? 0) + 1;
  idSequence.set("next", next);
  return `${TAG_NAME}-${next}-range`;
}

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist, and
  `class X extends HTMLElement` throws at module-evaluation time — which
  would make this module unsafe to import from code that also runs
  server-side, a property every file in behaviors/ keeps (see ./shared). The
  stand-in base is never instantiated there: connectedCallback only exists in
  a browser, and the guarded define below never runs without customElements.
  This is what lets the Astro skin import this module's strings helpers in
  frontmatter.
*/
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined"
    ? (class {} as unknown as typeof HTMLElement)
    : HTMLElement;

/** Everything teardown needs to restore the served arrangement. */
interface BeforeAfterUi {
  range: HTMLInputElement;
  control: HTMLElement;
  readout: HTMLElement | null;
  /** The badge elements, cached at connect; their TEXT is re-read on every
      paint so live machine translation reaches the announcements. */
  badgeBefore: Element | null;
  badgeAfter: Element | null;
  aborter: AbortController;
  /** The root's inline --blocks-ba-t as served, restored on disconnect. */
  servedT: string;
  /** Attributes this behaviour minted, so teardown removes only its own. */
  mintedRangeId: boolean;
  mintedFor: boolean;
  mintedOrientation: boolean;
}

export class BlocksBeforeAfter extends BaseElement {
  private ui: BeforeAfterUi | null = null;
  private attrStrings: Partial<BeforeAfterStrings> = {};
  private stringsOverride: Partial<BeforeAfterStrings> | null = null;
  private text: BeforeAfterStrings = { ...defaultBeforeAfterStrings };
  private labels: { before: string; after: string } = {
    before: defaultBeforeAfterStrings.before,
    after: defaultBeforeAfterStrings.after,
  };
  private min = 0;
  private max = 100;

  /*
    Framework users set `strings` as a property, possibly before this class
    is defined; the own-property re-route in connectedCallback catches a
    pre-upgrade set. A post-attach set re-resolves and repaints, so late
    localisation is applied rather than queued.
  */
  get strings(): Partial<BeforeAfterStrings> | null {
    return this.stringsOverride;
  }

  set strings(value: Partial<BeforeAfterStrings> | null) {
    this.stringsOverride = value;
    if (this.ui !== null) {
      this.resolveText();
      this.paint();
    }
  }

  connectedCallback(): void {
    /* Re-entrancy gate and CSS gate in one attribute, exactly as tabs and
       narration: connectedCallback fires again on an in-document move, and
       enhancing twice would double-bind the listeners. */
    if (this.hasAttribute("data-blocks-ready")) return;

    /*
      Every bail-out below leaves the served document exactly as it was: two
      pictures stacked under their state names, captions below — complete
      and correct. Reaching one means the markup was hand-edited past the
      build guards, and the answer is the same as theirs: refuse quietly.
    */
    const range = this.querySelector<HTMLInputElement>(
      "input[type='range'].blocks-before-after__range",
    );
    const control = this.querySelector<HTMLElement>(".blocks-before-after__control");
    if (range === null || control === null) return;

    /* An unnamed slider is the defect this kit exists to prevent: without a
       label with text, the control would announce as "slider" and nothing
       else, so the comparison stays stacked instead. */
    const label = control.querySelector<HTMLLabelElement>("label.blocks-before-after__label");
    if (label === null || (label.textContent ?? "").trim() === "") return;

    const readout = this.querySelector<HTMLElement>(".blocks-before-after__readout");

    /* Repair the label/range wiring for hand-written markup; the skin
       always renders the pair. Minted attributes are recorded so teardown
       removes exactly what this behaviour added and nothing the author
       wrote. */
    let mintedRangeId = false;
    let mintedFor = false;
    if (range.id === "") {
      range.id = nextId();
      mintedRangeId = true;
    }
    if (label.htmlFor !== range.id) {
      label.htmlFor = range.id;
      mintedFor = true;
    }

    /*
      The vertical variant: the stylesheet already gave the range
      `writing-mode: vertical-lr`, which is what actually makes the platform
      treat it as a vertical slider (pointer axis and arrow keys follow —
      no key handling here). This mirrors the fact for AT explicitly, and
      only when the served markup did not already carry it.
    */
    let mintedOrientation = false;
    if (this.getAttribute("orientation") === "vertical" && !range.hasAttribute("aria-orientation")) {
      range.setAttribute("aria-orientation", "vertical");
      mintedOrientation = true;
    }

    /* range.min/max are "" when unset; the HTML defaults for a range are
       0 and 100, mirrored here so hand-written markup that omitted them
       still speaks correct shares. */
    this.min = range.min === "" ? 0 : Number(range.min);
    this.max = range.max === "" ? 100 : Number(range.max);
    if (!Number.isFinite(this.min)) this.min = 0;
    if (!Number.isFinite(this.max) || this.max <= this.min) this.max = this.min + 100;

    this.attrStrings = parseStrings(this.getAttribute("strings"));

    /* Upgrade race: a property set before define() landed on the instance
       itself, shadowing the prototype accessor. Re-route it. */
    if (Object.hasOwn(this, "strings")) {
      const own = (this as Record<string, unknown>).strings;
      delete (this as Record<string, unknown>).strings;
      if (own !== null && typeof own === "object") {
        this.stringsOverride = own as Partial<BeforeAfterStrings>;
      }
    }

    const aborter = new AbortController();
    this.ui = {
      range,
      control,
      readout,
      badgeBefore: this.querySelector(".blocks-before-after__badge--before"),
      badgeAfter: this.querySelector(".blocks-before-after__badge--after"),
      aborter,
      servedT: this.style.getPropertyValue("--blocks-ba-t"),
      mintedRangeId,
      mintedFor,
      mintedOrientation,
    };

    this.resolveText();

    range.addEventListener("input", () => this.paint(), { signal: aborter.signal });

    /*
      A reload can restore a range's value before this runs, and a bfcache
      restore can change it after. Painting on both events rather than only
      at startup keeps the divider on the value the input actually holds —
      the platform's form-restore is one of the reasons the control is a
      real range, so it must not be repainted away.
    */
    window.addEventListener("pageshow", () => this.paint(), { signal: aborter.signal });

    /*
      THE HANDOVER, last: the control is revealed only now that it does
      something, and the ready attribute — the only thing the stylesheet
      rearranges anything under — is set after that (conventions §1). Until
      this line the reader has the served stacked document, and it is a
      correct one.
    */
    range.hidden = false;
    control.hidden = false;
    this.setAttribute("data-blocks-ready", "");
    this.paint();
  }

  disconnectedCallback(): void {
    this.teardown();
  }

  /* ------------------------------------------------------------- internals */

  private resolveText(): void {
    /* mergeBeforeAfterStrings, not a spread: an explicit undefined entry
       (legal under Partial<BeforeAfterStrings>) must never clobber a
       default. */
    this.text = mergeBeforeAfterStrings(this.attrStrings, this.stringsOverride);
    this.resolveLabels();
  }

  /*
    The state names are the document's own words: the badges' text, which
    the skin renders from its label props and a hand-written page writes
    directly. Reading them from the document (rather than duplicating them
    into data attributes, as the source did) means a translated document
    produces a translated announcement with no second place for the names to
    drift. Called from every paint, not only at connect, because in-browser
    machine translation rewrites the badges' text nodes AFTER connect and
    leaves ARIA attributes untranslated — a connect-time snapshot would keep
    announcing the pre-translation names for the life of the page. The
    elements themselves are cached in ui; the per-paint cost is two
    textContent reads. The strings entries are only the fallback for
    badge-less markup.
  */
  private resolveLabels(): void {
    const before = (this.ui?.badgeBefore?.textContent ?? "").trim();
    const after = (this.ui?.badgeAfter?.textContent ?? "").trim();
    this.labels = {
      before: before !== "" ? before : this.text.before,
      after: after !== "" ? after : this.text.after,
    };
  }

  private paint(): void {
    const ui = this.ui;
    if (ui === null) return;

    /* Fresh names every repaint — see resolveLabels. */
    this.resolveLabels();

    const value = Number(ui.range.value);
    if (!Number.isFinite(value)) return;

    /*
      Unitless 0-to-1 on the root, so the stylesheet multiplies it into a
      percentage for the clip, a position for the divider, and an opacity
      for the badges from ONE number. Values derived from one property
      cannot drift apart, which is the whole discipline of this component.
    */
    const t = (value - this.min) / (this.max - this.min);
    this.style.setProperty("--blocks-ba-t", String(t));

    ui.range.setAttribute(
      "aria-valuetext",
      beforeAfterValueText(value, this.labels, this.text, this.min, this.max),
    );

    if (ui.readout !== null) {
      ui.readout.textContent = beforeAfterReadout(t * 100, this.text);
    }
  }

  /*
    The full inverse of connectedCallback: listeners released, the control
    re-hidden (a slider with no behaviour must leave the layout and the
    accessibility tree, exactly as it was served), minted attributes lifted,
    the served inline --blocks-ba-t restored. aria-valuetext is deliberately
    left as painted — it still describes the value the range actually holds,
    and the range is hidden anyway. A router that lifts this element out and
    re-inserts it therefore passes through served-complete and re-enhances
    cleanly; one that discards it leaks nothing (every listener hangs off
    the aborted controller).
  */
  private teardown(): void {
    const ui = this.ui;
    if (ui === null) return;

    ui.aborter.abort();

    ui.range.hidden = true;
    ui.control.hidden = true;

    if (ui.mintedOrientation) ui.range.removeAttribute("aria-orientation");
    if (ui.mintedFor) {
      const label = ui.control.querySelector<HTMLLabelElement>(
        "label.blocks-before-after__label",
      );
      label?.removeAttribute("for");
    }
    if (ui.mintedRangeId) ui.range.removeAttribute("id");

    if (ui.servedT === "") {
      this.style.removeProperty("--blocks-ba-t");
    } else {
      this.style.setProperty("--blocks-ba-t", ui.servedT);
    }

    this.removeAttribute("data-blocks-ready");
    this.ui = null;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-before-after": BlocksBeforeAfter;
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
  optimizing bundler would otherwise drop the import and every comparison
  would ship served-only with no error anywhere.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksBeforeAfter);
  }
}

export default BlocksBeforeAfter;
