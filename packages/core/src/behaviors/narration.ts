/*
  The behaviour behind <blocks-narration> — the kit's narration player, ported
  from the seth-future AudioPlayer (a ~1,650-line Svelte island) to a
  framework-neutral custom element.

  WHAT THIS SCRIPT ADDS, stated as subtraction rather than construction: a
  <blocks-narration> is already a working audio player before this file loads.
  The served HTML is a native <audio controls preload="metadata"> under a
  visible title, with a plain link to the file inside the element for user
  agents that cannot play it. That is not a degraded mode — every reader can
  play, pause, seek, and hear the narration with no JavaScript at all. This
  script REPLACES the native controls with a richer set (level meter, spoken
  scrubber, speed cycling, a floating mini control), and it removes the
  `controls` attribute only after every replacement control is wired. If the
  script never arrives — dropped request, CSP, broken extension — nothing was
  taken, because nothing had been replaced. This inverts the source component,
  which server-rendered inert controls and made the reader wait for hydration;
  the port is strictly better on that one axis and deliberately identical on
  every other (conventions §1).

  A CUSTOM ELEMENT, not a module-scope query loop, for the same reason as
  <blocks-tabs> (see tabs.ts): connectedCallback IS the router-swap re-init
  mechanism, so a view-transition body swap re-enhances by construction and
  onPageLoad() from ./shared is deliberately unused. disconnectedCallback is
  the exact inverse: it tears every listener down AND restores the served
  arrangement (controls attribute back, built DOM removed, moved nodes
  returned), so an element a router lifts out and re-inserts passes through
  served-complete on the way — "rewrites nothing it cannot back", made
  literal.

  ---------------------------------------------------------------------------
  THE STATE MODEL, ported verbatim because it is the component's soul.

  `playing` is INTENT: the element is not paused. It flips on the `play`
  event, which fires the moment play() is called, with no data required. The
  button's glyph and name hang on this one, because from that instant the
  button's job is to pause.

  `sounding` is FACT: audio is actually coming out. It flips on `playing`
  (the media event — playback able to proceed) and off on `waiting` (the
  stream running dry). Anything that reports whether audio is MOVING hangs on
  this one; the level meter animating over a silent cold-start download is
  the exact thing a level meter must not do.

  `waiting` is DERIVED, never stored: the gap between the two booleans above
  (`playing && !sounding && !failed`). There is no path that sets it true and
  forgets to set it false, because there is nothing to set — sound arriving
  closes it, a pause closes it, the end closes it, and a failure closes it
  through the third term. `revealWait` (the 400ms reveal delay) is owned by
  the only timer in the player, and the timer owns exactly one thing: whether
  the delay has elapsed. It never decides whether the player is waiting, so a
  stale timer cannot paint a waiting state over a playing one.

  THE ANNOUNCEMENT DISCIPLINE. One polite live region, and only for changes
  the reader cannot already hear:

  - suppressed while focus is inside the player (the control they just
    operated has a name that changed with it; a live message on top of that
    is double speech);
  - "Playing" fires only when sound actually starts — announced from the
    `playing` event, armed by the play request (`announcePlayback`) and spent
    by the first sound that answers it, so a mid-stream rebuffer does not
    stutter "Playing" on every recovery. The gap between request and sound
    sits under aria-busy, which is exactly the condition under which
    assistive technology is entitled to hold announcements back;
  - a pause caused by ANOTHER player claiming the page is silent
    (`yieldingToAnother`): the reader hears the player they operated name
    itself, and this one going quiet is implied;
  - "Narration ended" replaces the redundant pause message (ended fires pause
    first; the pause handler checks `audio.ended` and stands down).

  THE SPACE SHORTCUT. One document-level listener for the whole page, owned
  through the window-keyed registry so duplicate bundles cannot double-bind,
  armed only after the reader first presses play, and vetoed per keystroke by
  a composedPath() scan over form fields, buttons, contenteditable, shadow
  roots, ARIA roles where space already means something, ANY FOCUSED ELEMENT
  WITH SOMEWHERE TO SCROLL (space is the platform's scroll key there, and a
  role list cannot name the kit's own `role="group"` scrollers without the
  player's own group wrapper vetoing itself), and ANY MODAL <dialog> THE
  KEYSTROKE CAME FROM that does not contain this player — a page-wide
  shortcut must not act for a region the platform has declared inert.
  Space is
  deliberately the only shortcut: WCAG 2.2 SC 2.1.4 governs shortcuts built
  from letter/punctuation/number/symbol characters, and space is none of
  those, so it sits outside the criterion; J/K/L would be inside it and would
  need a remapping UI to be conformant. An aria-describedby hint documents
  the behaviour to AT users before it is ever armed.

  THE FLOATING MINI CONTROL (FAB) appears only when BOTH are true: playback
  has started AND the card has exited through the viewport TOP
  (IntersectionObserver, boundingClientRect.top < 0). Below the fold the card
  simply has not been read yet, and a floating duplicate of a control you
  have not reached is clutter. This intent gating is the source's real
  innovation and is preserved exactly. The control stays while it holds
  keyboard focus, so a scroll can never pull it out from under a keyboard
  user mid-interaction. It renders as popover="manual" in the browser top
  layer (escapes every stacking context; display:none while closed, so it is
  neither focusable nor in the accessibility tree) with a fixed-position
  fallback where the API is absent.

  Two capabilities the source FAB lacked, added per the extraction audit:

  - DISMISSAL. The source's manual popover opted out of light dismiss and
    offered no close control, so a low-vision zoom user could not get rid of
    a control occluding their text. The mini control now carries a labelled
    close button, and Escape while focus is inside it dismisses too.
    Dismissal hides the FAB until the next explicit play action (the `play`
    event clears it); focus is returned to the inline play button with
    preventScroll so the reader keeps their place.
  - SKIP-BACK. A 15-second skip-back button, because the source offered no
    seek at all away from the card and "what did that sentence say" is the
    seek a narration listener actually performs.

  FAILURE HANDLING: a transient fetch error must be able to END. `failed`
  latches on `error`, clears on `canplay`/`loadeddata` (the element's own
  report that the error message is no longer true), and the failure note
  offers an in-place "Try again" (audio.load()) before the off-page direct
  link. A rejected play() promise is handled; AbortError is ignored because
  an abort just means a pause landed first, which is what fast toggling does.

  MOTION: this file contains none. Every animation and transition lives in
  the component stylesheet, composed from --blocks-* motion tokens that
  tokens.css collapses centrally under prefers-reduced-motion (conventions
  §3). Two rules bind any future change here: never await `transitionend`
  (kit durations may be 0, and a 0s transition never fires the event), and
  any JS that must know the preference calls prefersReducedMotion() from
  ./shared at the moment of use — a live matchMedia read, never a cached
  boolean. Nothing in this file currently needs either, and that absence is
  a property to preserve, not an accident.

  STRINGS: every human-readable string — names, announcements, the shortcut
  hint, the failure sentence, the spoken time units — is a template in one
  strings object with English defaults, overridable through a `strings` JSON
  attribute or property (conventions §6). Nothing about a narration vendor is
  baked in anywhere: badge text and attribution are served HTML owned by the
  skin, not this behaviour.
*/

import { windowRegistry } from "./shared.ts";

const TAG_NAME = "blocks-narration";

/*
  Arrows move five seconds and the page keys move thirty: a one-second arrow
  step would be 235 presses across a four-minute narration. Home and End are
  left to the native range input — min and max are already the right targets.
*/
const SEEK_STEP = 5;
const SEEK_STEP_LARGE = 30;

/* The mini control's skip-back, and the default seek offset offered to the
   Media Session's seekbackward/seekforward when the OS does not name one.
   15s is roughly one spoken sentence plus its run-up. */
const SKIP_BACK = 15;

/*
  How long the player waits before it admits to waiting.

  Every play request passes through "asked for, not yet sounding", including
  the ones that resolve in one frame off a warm cache. Showing the waiting
  state the instant that gap opens would blink it on and off on every press —
  a cue that fires on both the fast path and the slow one is not a cue. 400ms
  keeps it under the interruption threshold on a fast load and well inside
  the one-second flow limit on a slow one.
*/
const BUFFER_REVEAL_DELAY = 400;

/* A saved position within this many seconds of the end is treated as
   finished: restoring a reader to the last breath of a narration they
   completed is worse than starting over. */
const RESTORE_EPSILON = 5;

/*
  0.75 is in the DEFAULT set on purpose. The source shipped [1, 1.5, 2] with
  no way below 1x, which shut out listeners with processing disabilities who
  need slower-than-recorded speech — the one group a narration player exists
  for more than anyone. Sub-1x must be reachable without configuration.
  Playback starts at 1 (the element's own default rate).
*/
const DEFAULT_SPEEDS: readonly number[] = [0.75, 1, 1.5, 2];

/* ==========================================================================
   STRINGS (conventions §6)

   Flat templates with {placeholders} rather than functions, so the whole
   surface survives a JSON round-trip through the `strings` attribute. The
   spoken-time units are the crudest corner (two grammatical numbers only);
   languages with richer plural rules can override the templates that embed
   them, and the limitation is documented in the component doc.
   ========================================================================== */

export interface NarrationStrings {
  /** Accessible name of the play control while paused. */
  play: string;
  /** Accessible name of the play control while playing. */
  pause: string;
  /** Accessible name of the scrubber (rendered as a real <label>). */
  scrubber: string;
  /** Visible text of the speed pill. {rate} */
  speedValue: string;
  /** Accessible name of the speed pill; names the CURRENT speed and the one
      activation switches to, as in the source. {rate} {next} */
  speedButton: string;
  /** Polite announcement after a speed change. {rate} */
  speedChanged: string;
  /** Visible text of the mini control's skip-back pill. {seconds} */
  skipBackValue: string;
  /** Accessible name of the skip-back pill. {seconds} */
  skipBack: string;
  /** Accessible name of the mini control's close button. */
  dismiss: string;
  /** Accessible name of the mini control group. {title} */
  miniGroup: string;
  /** The aria-describedby hint documenting the global space shortcut. */
  spaceHint: string;
  /** Announced when sound actually starts (never on mere intent). */
  playing: string;
  /** Announced on a reader-caused pause (never on yielding to a rival). */
  paused: string;
  /** Announced at the end of the track, replacing the pause message. */
  ended: string;
  /** Announced when a latched failure clears itself. */
  ready: string;
  /** Announced when a play() request is refused. */
  playFailed: string;
  /** Announced when the element reports a load error. */
  loadFailed: string;
  /** Failure note, first segment (before the retry button). */
  failureNote: string;
  /** The in-place retry button's text. */
  retry: string;
  /** Failure note, joiner between retry and the direct link. */
  failureJoiner: string;
  /** The direct link's text. */
  failureLink: string;
  /** Failure note, terminal punctuation after the link. */
  failureSuffix: string;
  /** Spoken time units (two grammatical numbers; see the section header). */
  hour: string;
  hours: string;
  minute: string;
  minutes: string;
  second: string;
  seconds: string;
  /** Spoken position: {current} {total} are already spoken-word times. */
  positionOf: string;
  /** Served by the Astro skin: the WCAG 1.2.1 relationship line. */
  transcriptNote: string;
  /** Served by the Astro skin: the fallback link inside <audio>. */
  fallbackLink: string;
  /** Served by the Astro skin: label of the print-only URL line. */
  printLabel: string;
  /**
   * Served by the Astro skin: hidden suffix inside the attribution link,
   * which opens a new tab and must say so.
   *
   * One key name, one string, one whitespace contract across the kit —
   * `newTab: " (opens in a new tab)"`, the space IN the string, never in
   * the markup (prose/strings.ts holds the normative note). THE LEADING
   * SPACE IS LOAD BEARING and must survive translation: the accessible
   * name is the concatenation of the anchor's text nodes, several engines
   * historically inserted no separator, and without it a reader hears
   * "ElevenLabs(opens in a new tab)" as one word.
   */
  newTab: string;
}

export const defaultNarrationStrings: NarrationStrings = {
  play: "Play narration",
  pause: "Pause narration",
  scrubber: "Playback position",
  speedValue: "{rate}x",
  speedButton: "{rate}x playback speed. Activate for {next}x.",
  speedChanged: "Playback speed {rate} times normal",
  skipBackValue: "-{seconds}s",
  skipBack: "Back {seconds} seconds",
  dismiss: "Hide floating narration controls",
  miniGroup: "Narration controls: {title}",
  spaceHint:
    "Once the narration has been started, the space bar plays and pauses it from anywhere on the page.",
  playing: "Playing",
  paused: "Paused",
  ended: "Narration ended",
  ready: "The narration is ready.",
  playFailed: "The narration could not be played.",
  loadFailed: "The narration could not be loaded.",
  failureNote: "This narration could not be loaded.",
  retry: "Try again",
  failureJoiner: "or",
  failureLink: "open the audio file directly",
  failureSuffix: ".",
  hour: "hour",
  hours: "hours",
  minute: "minute",
  minutes: "minutes",
  second: "second",
  seconds: "seconds",
  positionOf: "{current} of {total}",
  transcriptNote: "This audio narrates the article on this page.",
  fallbackLink: "Download the narration audio file",
  printLabel: "Narration audio:",
  newTab: " (opens in a new tab)",
};

/*
  The one legal way to merge string layers, shared by the behaviour's
  resolveText and the Astro skin's served-string rendering. A plain spread
  would let an explicit `{ play: undefined }` — which Partial<NarrationStrings>
  permits, and which conditional object building produces naturally — clobber
  a default with undefined and render "undefined" (or an empty link) where a
  name should be. Only present string values on known keys override; later
  layers win.
*/
export function mergeNarrationStrings(
  ...layers: Array<Partial<NarrationStrings> | null | undefined>
): NarrationStrings {
  const merged: NarrationStrings = { ...defaultNarrationStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultNarrationStrings) bag[key] = value;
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

/** Clock format, for the eye: 2:14, or 1:02:14 past the hour. */
function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = whole % 60;
  const padded = String(rest).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${padded}`
    : `${minutes}:${padded}`;
}

/*
  Words, for the ear. Screen readers read "2:14" as "two fourteen" or "two
  colon fourteen" depending on the reader and its punctuation setting, and
  neither is a duration. The scrubber's aria-valuetext gets this instead —
  derived from WHOLE seconds by every caller, so the attribute only patches
  when the spoken value actually changes: timeupdate fires roughly four times
  a second, and a slider whose accessible value changes four times a second
  is read out four times a second while it holds focus.
*/
function spoken(seconds: number, text: NarrationStrings): string {
  if (!Number.isFinite(seconds) || seconds < 0) return `0 ${text.seconds}`;
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = whole % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? text.hour : text.hours}`);
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? text.minute : text.minutes}`);
  if (rest > 0 || parts.length === 0)
    parts.push(`${rest} ${rest === 1 ? text.second : text.seconds}`);
  return parts.join(" ");
}

/* ==========================================================================
   POSITION PERSISTENCE (opt-in via the `persist` attribute)

   localStorage keyed by the resolved audio URL. EVERY access is wrapped:
   private browsing modes throw on the property access itself, not only on
   setItem, and a narration player must never die of a storage quota.
   ========================================================================== */

function storageRead(key: string): number | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : null;
  } catch {
    return null; // Storage denied: persistence quietly does not exist.
  }
}

function storageWrite(key: string, seconds: number): void {
  try {
    window.localStorage.setItem(key, String(seconds));
  } catch {
    // Quota or denial: the feature degrades to "no memory", never to an error.
  }
}

function storageClear(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Same contract as above.
  }
}

/* ==========================================================================
   CROSS-INSTANCE COORDINATION

   Narration is a per-article contract, so more than one player can share a
   page (an index of narrated posts, a post embedding another). One document
   keydown listener for the whole page, owned by whichever player the reader
   started last; starting one player pauses the rest.

   State lives in the window-keyed registry, NOT module scope (conventions
   §5): a site bundle and an island bundle can each carry a copy of this
   module, and module scope would give each copy its own instance Set — two
   space listeners, two players talking over each other. The keydown handler
   function itself is stored in the shared state so whichever copy removes
   the listener removes THE listener, not its own twin.
   ========================================================================== */

interface NarrationController {
  toggle(): void;
  /** Pause because a rival claimed the page — the announcement stays silent. */
  pauseForRival(): void;
  /**
   * Whether this player's element is inside `container`.
   *
   * Asked by the Space veto to answer one question: when a keystroke arrives
   * from inside a modal dialog, is the player the shortcut would toggle
   * inside that dialog too, or out on the inert page behind it. Exposed as a
   * predicate rather than as the element, so the coordination layer stays a
   * set of capabilities rather than a set of DOM handles.
   */
  isInside(container: Node): boolean;
}

interface Coordination {
  instances: Set<NarrationController>;
  active: NarrationController | null;
  keydown: ((event: KeyboardEvent) => void) | null;
}

const coordinationRegistry = windowRegistry<string, Coordination>("blocks-narration/coordination");

function coordination(): Coordination {
  let state = coordinationRegistry.get("state");
  if (state === undefined) {
    state = { instances: new Set(), active: null, keydown: null };
    coordinationRegistry.set("state", state);
  }
  return state;
}

/*
  Roles where the space bar already means something. Checked by role as well
  as tag name because a component that behaves like a button often is not one.
*/
const SPACE_IS_TAKEN = new Set([
  "button",
  "checkbox",
  "combobox",
  "gridcell",
  "link",
  "listbox",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "radio",
  "searchbox",
  "slider",
  "spinbutton",
  "switch",
  "tab",
  "textbox",
  "treeitem",
]);

const SPACE_IS_TAKEN_TAGS = new Set([
  "A",
  "AUDIO",
  "BUTTON",
  "DETAILS",
  "INPUT",
  "SELECT",
  "SUMMARY",
  "TEXTAREA",
  "VIDEO",
]);

/*
  THE MODAL TEST. `:modal` shipped after `<dialog>` did in two engines
  (Safari 15.4–15.5, Firefox 98–102), and `matches()` throws on a pseudo-class
  the engine does not know, so the selector is probed once and cached. The
  fallback over-vetoes for a NON-modal open dialog in those two versions,
  which costs the shortcut a keystroke and never steals one — the safe
  direction for a veto.
*/
let modalSelector: string | null = null;

function modalDialogSelector(): string {
  if (modalSelector !== null) return modalSelector;
  /* Off the DOM there is nothing to probe with and no keystroke to answer;
     the answer is never read, and this keeps the module importable
     server-side like every other file in behaviors/ (see ./shared). */
  if (typeof document === "undefined") return ":modal";
  modalSelector = ":modal";
  try {
    document.createElement("dialog").matches(":modal");
  } catch {
    modalSelector = "[open]";
  }
  return modalSelector;
}

/*
  composedPath() rather than document.activeElement. A field inside a shadow
  root reports its host as the active element, so a custom editor would read
  as a plain div and the shortcut would fire mid-sentence. The path also lets
  an interactive ancestor veto, which covers a focusable wrapper around
  non-focusable content.
*/
function spaceIsSpokenFor(event: KeyboardEvent, active: NarrationController): boolean {
  for (const node of event.composedPath()) {
    if (!(node instanceof HTMLElement)) continue;
    if (node.isContentEditable) return true;
    if (SPACE_IS_TAKEN_TAGS.has(node.tagName)) return true;
    const role = node.getAttribute("role");
    if (role !== null && SPACE_IS_TAKEN.has(role)) return true;

    /*
      SPACE IS THE SCROLL KEY on a focused scroll container, and the role
      lists above cannot say so. Every focusable scroll container this kit
      mints is `role="group" tabindex="0"` — prose-pre, prose-table,
      product-shelf (a build error to omit, guards.ts), the carousel
      filmstrip, the playground panes, and the lightbox stage — and `group`
      cannot go in SPACE_IS_TAKEN, because the player's own floating control
      is a `role="group"` wrapper and would start vetoing its own shortcut.

      So the test is the behaviour rather than the label: this element takes
      focus AND has somewhere to scroll, which is exactly "the platform
      already answers Space here". It needs no role list, it covers
      hand-written consumer scrollers a role list would miss, and it goes
      false again the moment scroll-region demotes a fence that no longer
      overflows — at which point Space is the page key and the shortcut is
      welcome to it. Nothing calls preventDefault on the platform's own
      scroll keys, so the defaultPrevented guard below never caught this.

      Ordered after the cheap tests and gated on tabIndex first: the
      scrollWidth read is a layout flush, and it runs only for a focusable
      node on the path of a bare Space press.
    */
    if (
      node.tabIndex >= 0 &&
      (node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight)
    ) {
      return true;
    }

    /*
      THE TOP LAYER, and the general rule it settles: a page-wide shortcut
      must not act for a region the platform has declared inert.

      `showModal()` makes every element outside the dialog inert — including
      this player, its card, and its floating control, which is in the top
      layer but was shown first. Keydowns raised inside the dialog still
      bubble to `document`, so without this the shortcut fired for a player
      the reader could neither see nor stop: the only ways out were Escape,
      closing the image they were reading, or Space again. The kit's own
      lightbox is the concrete case — its stage is a scroll container whose
      whole pan model is the platform's, and Space is part of that set.

      A player INSIDE the open dialog is not inert and keeps its shortcut,
      which is why this asks the controller rather than vetoing on sight.
      Only modal dialogs qualify: a popover, however it is styled, leaves the
      rest of the page live, so it makes nothing inert and vetoes nothing.
    */
    if (
      node.tagName === "DIALOG" &&
      node.matches(modalDialogSelector()) &&
      !active.isInside(node)
    ) {
      return true;
    }
  }
  return false;
}

function onDocumentKeydown(event: KeyboardEvent): void {
  const state = coordination();
  const active = state.active;
  if (event.code !== "Space" || active === null) return;
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (event.isComposing || event.defaultPrevented) return;
  if (spaceIsSpokenFor(event, active)) return;

  event.preventDefault();
  active.toggle();
}

function registerInstance(controller: NarrationController): () => void {
  const state = coordination();
  state.instances.add(controller);
  if (state.keydown === null && typeof document !== "undefined") {
    const handler = (event: KeyboardEvent): void => {
      onDocumentKeydown(event);
    };
    state.keydown = handler;
    document.addEventListener("keydown", handler);
  }

  return () => {
    const current = coordination();
    current.instances.delete(controller);
    if (current.active === controller) current.active = null;
    if (
      current.instances.size === 0 &&
      current.keydown !== null &&
      typeof document !== "undefined"
    ) {
      document.removeEventListener("keydown", current.keydown);
      current.keydown = null;
    }
  };
}

function claimPlayback(controller: NarrationController): void {
  const state = coordination();
  for (const other of state.instances) {
    if (other !== controller) other.pauseForRival();
  }
  state.active = controller;
}

/* Unique-per-document ids, shared across duplicate bundles for the same
   reason as the tabs id sequence (see tabs.ts). */
const idSequence = windowRegistry<string, number>("blocks-narration/id-sequence");

function nextGroup(): string {
  const next = (idSequence.get("next") ?? 0) + 1;
  idSequence.set("next", next);
  return `${TAG_NAME}-${next}`;
}

/* ==========================================================================
   ATTRIBUTE PARSING — forgiving at runtime because the build guards in the
   Astro skin already refuse malformed input at the only authoring surface
   that has a build. A hand-written page with a broken attribute gets the
   default plus a console note, never a dead player.
   ========================================================================== */

/*
  Engines may refuse playbackRate values they cannot render — the HTML spec
  permits a NotSupportedError, and Chromium throws outside [0.0625, 16] — so
  a "positive number" that passes a naive check can still blow up the speed
  pill's click handler at runtime. The build guard enforces the same bounds
  at the authoring surface; this mirrors it for hand-written pages.
*/
const RATE_MIN = 0.0625;
const RATE_MAX = 16;

function parseSpeeds(raw: string | null): number[] {
  if (raw === null || raw.trim() === "") return DEFAULT_SPEEDS.slice();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      Array.isArray(parsed) &&
      parsed.length > 0 &&
      parsed.every(
        (value): value is number =>
          typeof value === "number" &&
          Number.isFinite(value) &&
          value >= RATE_MIN &&
          value <= RATE_MAX,
      )
    ) {
      /* Deduped, first occurrence wins: nextRate() walks the cycle by
         indexOf, and a duplicated value would send every activation back to
         its first twin — the values after it become unreachable forever. */
      return [...new Set(parsed)];
    }
  } catch {
    // Fall through to the warning below.
  }
  console.warn(
    `[${TAG_NAME}] Ignoring an invalid speeds attribute. Expected a JSON array of numbers between ${RATE_MIN} and ${RATE_MAX} (the playbackRate range engines support), e.g. [0.75, 1, 1.5, 2].`,
  );
  return DEFAULT_SPEEDS.slice();
}

function parseStrings(raw: string | null): Partial<NarrationStrings> {
  if (raw === null || raw.trim() === "") return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") out[key] = value;
      }
      return out as Partial<NarrationStrings>;
    }
  } catch {
    // Fall through to the warning below.
  }
  console.warn(
    `[${TAG_NAME}] Ignoring an invalid strings attribute. Expected a JSON object of strings.`,
  );
  return {};
}

/* ==========================================================================
   DOM BUILDERS
   ========================================================================== */

const SVG_NS = "http://www.w3.org/2000/svg";

function hiddenText(text: string): HTMLSpanElement {
  const span = document.createElement("span");
  span.className = "blocks-visually-hidden";
  span.textContent = text;
  return span;
}

/*
  Play and pause as ONE object rather than two drawings: two halves of one
  shape, each clipped by a four-point polygon, and the two states are two
  sets of four points that CSS interpolates (the triangle shears and squares
  up into the bars). A glyph vanishing and a different glyph appearing reads
  as "some other control is here now"; the morph shows the same control
  changing. The polygons live in narration.css; this span is deliberately
  empty of meaning (aria-hidden) because the button's name — a visually
  hidden span, real document text — is the meaning.
*/
function buildTransport(): HTMLSpanElement {
  const transport = document.createElement("span");
  transport.className = "blocks-narration__transport";
  transport.setAttribute("data-blocks-part", "narration-transport");
  transport.setAttribute("aria-hidden", "true");
  for (let index = 0; index < 2; index += 1) {
    const half = document.createElement("span");
    half.className = "blocks-narration__transport-half";
    transport.append(half);
  }
  return transport;
}

function buildCloseGlyph(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", "M6 6 L18 18 M18 6 L6 18");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  path.setAttribute("stroke-linecap", "round");
  svg.append(path);
  return svg;
}

/* The mini control's progress ring: pathLength="100" normalises the
   circumference so stroke-dashoffset is a plain percentage, piped from the
   same CSS custom property as the card's progress fill. */
function buildRing(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "blocks-narration__mini-ring");
  svg.setAttribute("data-blocks-part", "narration-mini-ring");
  svg.setAttribute("viewBox", "0 0 52 52");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const track = document.createElementNS(SVG_NS, "circle");
  track.setAttribute("class", "blocks-narration__mini-ring-track");
  track.setAttribute("data-blocks-part", "narration-mini-ring-track");
  track.setAttribute("cx", "26");
  track.setAttribute("cy", "26");
  track.setAttribute("r", "23.5");
  const fill = document.createElementNS(SVG_NS, "circle");
  fill.setAttribute("class", "blocks-narration__mini-ring-fill");
  fill.setAttribute("data-blocks-part", "narration-mini-ring-fill");
  fill.setAttribute("cx", "26");
  fill.setAttribute("cy", "26");
  fill.setAttribute("r", "23.5");
  fill.setAttribute("pathLength", "100");
  svg.append(track, fill);
  return svg;
}

interface PillRefs {
  button: HTMLButtonElement;
  value: HTMLSpanElement;
  name: HTMLSpanElement;
}

/*
  The speed and skip-back pills share one anatomy: a visible mono value
  ("1x", "-15s") that is aria-hidden, plus a visually hidden span carrying
  the full accessible name as document text (conventions §5 — the source
  used aria-label; the kit does not). The visible value is hidden from AT so
  translators control the ENTIRE spoken string through one template — the
  default templates repeat the visible value inside the name, which is what
  keeps WCAG 2.5.3 (Label in Name) satisfied; the component doc warns
  overrides to do the same.
*/
function buildPill(className: string, part: string): PillRefs {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.setAttribute("data-blocks-part", part);
  const value = document.createElement("span");
  value.className = `${className}-value`;
  value.setAttribute("aria-hidden", "true");
  const name = hiddenText("");
  button.append(value, name);
  return { button, value, name };
}

/* ==========================================================================
   THE ELEMENT
   ========================================================================== */

/* Off the DOM (SSR, tests) HTMLElement does not exist, and `class X extends
   HTMLElement` throws at module-evaluation time. The stand-in base is never
   instantiated there: connectedCallback only exists in a browser, and the
   guarded define below never runs without customElements. This is what lets
   the Astro skin import this module's strings/types in frontmatter. */
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

/** Everything the behaviour built or moved, so teardown can put it all back. */
interface NarrationUi {
  audio: HTMLAudioElement;
  card: HTMLElement;
  head: HTMLElement;
  /** Where the head goes back on teardown (captured before anything moved). */
  headAnchor: ChildNode | null;
  headHome: ParentNode;
  inner: HTMLElement;
  play: HTMLButtonElement;
  playName: HTMLSpanElement;
  timeNow: HTMLSpanElement;
  timeTotal: HTMLSpanElement;
  spokenTime: HTMLSpanElement;
  scrubber: HTMLInputElement;
  speed: PillRefs;
  failure: HTMLParagraphElement;
  retryButton: HTMLButtonElement;
  directLink: HTMLAnchorElement;
  hint: HTMLParagraphElement;
  live: HTMLParagraphElement;
  mini: HTMLDivElement;
  miniPlay: HTMLButtonElement;
  miniPlayName: HTMLSpanElement;
  miniSpeed: PillRefs;
  miniSkip: PillRefs;
  miniSkipName: HTMLSpanElement;
  miniClose: HTMLButtonElement;
  miniCloseName: HTMLSpanElement;
  miniLabel: HTMLSpanElement;
}

/** Last-written DOM values, so update() only patches what actually changed
    (the aria-valuetext discipline generalised to every string it writes). */
interface DrawnCache {
  playLabel: string | null;
  timeNow: string | null;
  timeTotal: string | null;
  valueText: string | null;
  speedValue: string | null;
  speedName: string | null;
  scrubMax: string | null;
  scrubValue: string | null;
  scrubDisabled: boolean | null;
  playDisabled: boolean | null;
  progress: string | null;
  miniOpen: boolean | null;
  busy: string | null;
}

function emptyDrawn(): DrawnCache {
  return {
    playLabel: null,
    timeNow: null,
    timeTotal: null,
    valueText: null,
    speedValue: null,
    speedName: null,
    scrubMax: null,
    scrubValue: null,
    scrubDisabled: null,
    playDisabled: null,
    progress: null,
    miniOpen: null,
    busy: null,
  };
}

export class BlocksNarration extends BaseElement {
  /* -- configuration, resolved at attach ---------------------------------- */
  private speeds: number[] = DEFAULT_SPEEDS.slice();
  private persist = false;
  private artworkUrl: string | null = null;
  private attrStrings: Partial<NarrationStrings> = {};
  private stringsOverride: Partial<NarrationStrings> | null = null;
  private text: NarrationStrings = { ...defaultNarrationStrings };

  /* -- media state (see the header for the playing/sounding split) -------- */
  private playing = false;
  private sounding = false;
  private currentTime = 0;
  private totalDuration = Number.NaN;
  private rate = 1;
  private failed = false;
  private started = false;
  private scrolledPast = false;
  private focusInMini = false;
  private revealWait = false;
  private fabDismissed = false;
  private topLayer = false;

  /* Set only while another player is taking over, so this one's pause stays
     silent; armed by a play request and spent by the first sound that
     answers it, so a rebuffer does not re-announce "Playing". */
  private yieldingToAnother = false;
  private announcePlayback = false;

  /* -- wiring ------------------------------------------------------------- */
  private ui: NarrationUi | null = null;
  private aborter: AbortController | null = null;
  private observer: IntersectionObserver | null = null;
  private unregister: (() => void) | null = null;
  private waitTimer: number | null = null;
  private controller: NarrationController | null = null;
  private drawn: DrawnCache = emptyDrawn();

  private titleText = "";
  private servedDuration: string | null = null;
  private srcHref = "";
  private storageKey = "";
  private restored = false;
  private lastSavedSecond = -1;

  /*
    Framework users set `strings` as a property, possibly before this class
    is defined (the upgrade race). The accessor stores the override; the
    own-property capture in connectedCallback re-routes a pre-upgrade set
    through it. Setting after attach re-resolves and repatches, so
    localisation can arrive late without a rebuild.
  */
  get strings(): Partial<NarrationStrings> | null {
    return this.stringsOverride;
  }

  set strings(value: Partial<NarrationStrings> | null) {
    this.stringsOverride = value;
    if (this.ui !== null) {
      this.resolveText();
      this.refreshText();
    }
  }

  connectedCallback(): void {
    /* Re-entrancy gate and CSS gate in one attribute, exactly as tabs. */
    if (this.hasAttribute("data-blocks-ready")) return;

    /*
      Every bail-out below leaves the served document exactly as it was:
      a native player under a visible title, fully operable. That is what
      makes strictness affordable — refusing to upgrade costs nothing, while
      upgrading anyway would strip working native controls and replace them
      with an unnamed or unwired imitation.
    */
    const audio =
      this.querySelector<HTMLAudioElement>(".blocks-narration__audio") ??
      this.querySelector<HTMLAudioElement>("audio");
    if (audio === null) return;

    const title = this.querySelector<HTMLElement>(".blocks-narration__title");
    const titleText = title?.textContent?.trim() ?? "";
    /* An audio file with no title is an unlabelled control for a screen
       reader user. The build guard refuses it; reaching this line means the
       markup was hand-edited past the guard, and the answer is the same. */
    if (title === null || titleText === "") return;

    const src =
      audio.getAttribute("src") ?? audio.querySelector("source")?.getAttribute("src") ?? "";
    if (src === "") return;

    this.titleText = titleText;
    this.srcHref = src;
    this.servedDuration =
      this.querySelector(".blocks-narration__duration")?.textContent?.trim() ?? null;

    /* Persistence keys on the RESOLVED URL so ../narration.mp3 written from
       two routes still counts as one recording. */
    try {
      this.storageKey = `${TAG_NAME}:pos:${new URL(src, document.baseURI).href}`;
    } catch {
      this.storageKey = `${TAG_NAME}:pos:${src}`;
    }

    this.speeds = parseSpeeds(this.getAttribute("speeds"));
    this.persist = this.hasAttribute("persist");
    this.artworkUrl = this.getAttribute("artwork");
    this.attrStrings = parseStrings(this.getAttribute("strings"));

    /* Upgrade race: a property set before define() landed on the instance
       itself, shadowing the prototype accessor. Re-route it. */
    if (Object.hasOwn(this, "strings")) {
      const own = (this as Record<string, unknown>).strings;
      delete (this as Record<string, unknown>).strings;
      if (own !== null && typeof own === "object") {
        this.stringsOverride = own as Partial<NarrationStrings>;
      }
    }
    this.resolveText();

    /* Fresh per-attach state, so disconnect → reconnect starts clean. */
    this.playing = false;
    this.sounding = false;
    this.currentTime = 0;
    this.totalDuration = Number.NaN;
    this.rate = 1;
    this.failed = false;
    this.started = false;
    this.scrolledPast = false;
    this.focusInMini = false;
    this.revealWait = false;
    this.fabDismissed = false;
    this.yieldingToAnother = false;
    this.announcePlayback = false;
    this.restored = false;
    this.lastSavedSecond = -1;
    this.drawn = emptyDrawn();

    this.topLayer =
      typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

    const card =
      this.querySelector<HTMLElement>(".blocks-narration__card") ?? (this as HTMLElement);
    const head = this.querySelector<HTMLElement>(".blocks-narration__head") ?? title;

    this.buildUi(audio, card, head, title);
    this.wire();
    this.syncFromElement();
    this.maybeRestorePosition();

    /*
      THE HANDOVER, last and in this order: the native controls come off only
      after every replacement control exists and is wired, and the ready
      attribute — the only thing the stylesheet hides anything under — is set
      after that. Until this line the reader has the served document, and it
      is a correct one. The accessible-name work (role, aria-labelledby) also
      waits until here: a name must never outlive the behaviour it describes
      (conventions §1).
    */
    audio.removeAttribute("controls");
    /* The card is a region named by its own visible title — document text
       via aria-labelledby, not an aria-label copy (conventions §5). */
    this.setAttribute("role", "region");
    const ui = this.ui;
    if (ui !== null) this.setAttribute("aria-labelledby", title.id);
    this.setAttribute("data-blocks-ready", "");
    this.update();
  }

  disconnectedCallback(): void {
    this.teardown();
  }

  /* ------------------------------------------------------------------ build */

  private buildUi(
    audio: HTMLAudioElement,
    card: HTMLElement,
    head: HTMLElement,
    title: HTMLElement,
  ): void {
    const group = nextGroup();
    const hintId = `${group}-hint`;
    const scrubId = `${group}-scrub`;
    const miniLabelId = `${group}-mini-label`;
    if (title.id === "") title.id = `${group}-title`;

    /* Captured BEFORE anything moves, so teardown can put the head back in
       its served position even if that position was "before the audio". */
    const headAnchor: ChildNode | null = head.nextSibling;
    const headHome: ParentNode = head.parentNode ?? card;

    /* --- the card row ---------------------------------------------------- */
    const inner = document.createElement("div");
    inner.className = "blocks-narration__inner";
    inner.setAttribute("data-blocks-part", "narration-inner");

    const lead = document.createElement("div");
    lead.className = "blocks-narration__lead";
    lead.setAttribute("data-blocks-part", "narration-lead");

    const play = document.createElement("button");
    play.type = "button";
    play.className = "blocks-narration__play";
    play.setAttribute("data-blocks-part", "narration-play");
    play.setAttribute("aria-describedby", hintId);
    const playName = hiddenText(this.text.play);
    play.append(buildTransport(), playName);

    /* The five-bar level meter. aria-hidden: it is a visual readout of the
       sounding/waiting facts the live region and button names already carry.
       Its three states are separated on shape AND tone AND motion in CSS so
       reduced motion (which removes only the motion column) still tells all
       three apart — see narration.css for the table. */
    const meter = document.createElement("div");
    meter.className = "blocks-narration__meter";
    meter.setAttribute("data-blocks-part", "narration-meter");
    meter.setAttribute("aria-hidden", "true");
    for (let index = 0; index < 5; index += 1) meter.append(document.createElement("span"));

    lead.append(play, meter);

    const track = document.createElement("div");
    track.className = "blocks-narration__track";
    track.setAttribute("data-blocks-part", "narration-track");

    const trackHead = document.createElement("div");
    trackHead.className = "blocks-narration__track-head";
    trackHead.setAttribute("data-blocks-part", "narration-track-head");

    /*
      The clock is for the eye only. "0:00 / 3:55" reaches a screen reader as
      a string of bare numbers, so a spoken equivalent in words sits beside
      it, visually hidden, derived from whole seconds, and NOT in a live
      region — read when the reader arrives, never announced four times a
      second.
    */
    const time = document.createElement("span");
    time.className = "blocks-narration__time blocks-tabular";
    time.setAttribute("data-blocks-part", "narration-time");
    time.setAttribute("aria-hidden", "true");
    const timeNow = document.createElement("span");
    timeNow.className = "blocks-narration__time-now";
    const timeSep = document.createElement("span");
    timeSep.className = "blocks-narration__time-sep";
    timeSep.textContent = "/";
    const timeTotal = document.createElement("span");
    timeTotal.className = "blocks-narration__time-total";
    time.append(timeNow, timeSep, timeTotal);
    const spokenTime = hiddenText("");

    /* The served head (badge + title) moves into the track head; teardown
       moves it back. Its text is never rewritten — the title stays the one
       the author served. */
    trackHead.append(head, time, spokenTime);

    const scrub = document.createElement("div");
    scrub.className = "blocks-narration__scrub";
    scrub.setAttribute("data-blocks-part", "narration-scrub");
    const rail = document.createElement("span");
    rail.className = "blocks-narration__scrub-rail";
    rail.setAttribute("data-blocks-part", "narration-scrub-rail");
    rail.setAttribute("aria-hidden", "true");
    const fill = document.createElement("span");
    fill.className = "blocks-narration__scrub-fill";
    fill.setAttribute("data-blocks-part", "narration-scrub-fill");
    fill.setAttribute("aria-hidden", "true");
    /* A real <label>, visually hidden — the scrubber's name as document text
       rather than the source's aria-label (conventions §5). */
    const scrubLabel = document.createElement("label");
    scrubLabel.className = "blocks-visually-hidden";
    scrubLabel.htmlFor = scrubId;
    scrubLabel.textContent = this.text.scrubber;
    /*
      A NATIVE range input. step=1 keeps aria-valuenow a whole number and the
      no-listener fallback sane; the keydown handler upgrades arrows to 5s
      and Page keys to 30s; Home/End are left native because min and max are
      already the right targets.
    */
    const scrubber = document.createElement("input");
    scrubber.type = "range";
    scrubber.id = scrubId;
    scrubber.className = "blocks-narration__scrubber";
    scrubber.setAttribute("data-blocks-part", "narration-scrubber");
    scrubber.min = "0";
    scrubber.max = "100";
    scrubber.step = "1";
    scrubber.value = "0";
    scrubber.disabled = true;
    scrub.append(rail, fill, scrubLabel, scrubber);

    track.append(trackHead, scrub);

    const aside = document.createElement("div");
    aside.className = "blocks-narration__aside";
    aside.setAttribute("data-blocks-part", "narration-aside");
    const speed = buildPill("blocks-narration__speed", "narration-speed");
    aside.append(speed.button);

    inner.append(lead, track, aside);

    /* --- failure note, outside the card row ------------------------------ */
    const failure = document.createElement("p");
    failure.className = "blocks-narration__failure";
    failure.setAttribute("data-blocks-part", "narration-failure");
    failure.hidden = true;
    const retryButton = document.createElement("button");
    retryButton.type = "button";
    retryButton.className = "blocks-narration__retry";
    retryButton.setAttribute("data-blocks-part", "narration-retry");
    retryButton.textContent = this.text.retry;
    const directLink = document.createElement("a");
    directLink.className = "blocks-narration__failure-link";
    directLink.setAttribute("data-blocks-part", "narration-failure-link");
    directLink.href = this.srcHref;
    directLink.textContent = this.text.failureLink;
    /* Retry first: the usual cause is a dropped request rather than a
       missing file, and the direct link sends the reader off the page to
       solve something a second attempt usually solves in place. */
    failure.append(
      document.createTextNode(`${this.text.failureNote} `),
      retryButton,
      document.createTextNode(` ${this.text.failureJoiner} `),
      directLink,
      document.createTextNode(this.text.failureSuffix),
    );

    /* --- shortcut hint and the one live region --------------------------- */
    const hint = document.createElement("p");
    hint.id = hintId;
    hint.className = "blocks-visually-hidden";
    hint.textContent = this.text.spaceHint;

    const live = document.createElement("p");
    live.className = "blocks-visually-hidden";
    live.setAttribute("aria-live", "polite");

    /* --- the floating mini control --------------------------------------- */
    const mini = document.createElement("div");
    mini.className = "blocks-narration__mini";
    mini.setAttribute("data-blocks-part", "narration-mini");
    mini.setAttribute("data-open", "false");
    mini.setAttribute("role", "group");
    mini.setAttribute("aria-labelledby", miniLabelId);
    /* popover="manual": scrolling must not light-dismiss it (scroll is how
       it appears), and it must coexist with any page popover. Only set when
       the API exists — otherwise it would be an unknown attribute on an
       element the fallback CSS positions. While closed a popover is
       display:none — out of the tab order and the accessibility tree. */
    if (this.topLayer) mini.setAttribute("popover", "manual");

    const miniLabel = hiddenText(format(this.text.miniGroup, { title: this.titleText }));
    miniLabel.id = miniLabelId;

    /*
      DOM order is visual order is focus order: close, speed, skip-back,
      play. The close control sits first so the escape hatch is the first
      stop for a keyboard user tabbing in — the FAB is an optional
      convenience, and leaving it must never be the hard part.
    */
    const miniClose = document.createElement("button");
    miniClose.type = "button";
    miniClose.className = "blocks-narration__mini-close";
    miniClose.setAttribute("data-blocks-part", "narration-mini-close");
    const miniCloseName = hiddenText(this.text.dismiss);
    miniClose.append(buildCloseGlyph(), miniCloseName);

    const miniSpeed = buildPill("blocks-narration__mini-speed", "narration-mini-speed");

    const miniSkip = buildPill("blocks-narration__mini-skip", "narration-mini-skip");
    miniSkip.value.textContent = format(this.text.skipBackValue, { seconds: SKIP_BACK });
    miniSkip.name.textContent = format(this.text.skipBack, { seconds: SKIP_BACK });

    const miniPlay = document.createElement("button");
    miniPlay.type = "button";
    miniPlay.className = "blocks-narration__mini-play";
    miniPlay.setAttribute("data-blocks-part", "narration-mini-play");
    miniPlay.setAttribute("aria-describedby", hintId);
    /* The tooltip the source carried, kept: on a multi-player page the FAB
       shows no visible text naming WHICH narration it controls — AT users
       get the group's aria-labelledby name, and this title is the only
       channel a sighted pointer user has for the same fact. Supplemental to
       the hidden-span name, never a substitute for it; titleText is fixed
       at attach, so refreshText has nothing to restamp. */
    miniPlay.title = this.titleText;
    const miniCore = document.createElement("span");
    miniCore.className = "blocks-narration__mini-core";
    miniCore.setAttribute("data-blocks-part", "narration-mini-core");
    miniCore.append(buildTransport());
    const miniPlayName = hiddenText(this.text.play);
    miniPlay.append(buildRing(), miniCore, miniPlayName);

    mini.append(miniLabel, miniClose, miniSpeed.button, miniSkip.button, miniPlay);

    /* --- assembly -------------------------------------------------------- */
    /* The row goes where the audio was, the audio stays exactly where it is
       (hidden by the UA sheet once `controls` comes off); everything else
       appends after the card, matching the source's section layout. */
    card.insertBefore(inner, audio);
    this.append(failure, hint, live, mini);

    this.ui = {
      audio,
      card,
      head,
      headAnchor,
      headHome,
      inner,
      play,
      playName,
      timeNow,
      timeTotal,
      spokenTime,
      scrubber,
      speed,
      failure,
      retryButton,
      directLink,
      hint,
      live,
      mini,
      miniPlay,
      miniPlayName,
      miniSpeed,
      miniSkip,
      miniSkipName: miniSkip.name,
      miniClose,
      miniCloseName,
      miniLabel,
    };
  }

  /* ------------------------------------------------------------------ wire */

  private wire(): void {
    const ui = this.ui;
    if (ui === null) return;

    const aborter = new AbortController();
    this.aborter = aborter;
    const signal = aborter.signal;
    const { audio } = ui;

    /* State comes only from the element's own events — the original source's
       hard-won rule. No handler below flips a boolean the element has not
       already made true. */
    audio.addEventListener("loadedmetadata", () => this.readDuration(), { signal });
    audio.addEventListener("durationchange", () => this.readDuration(), { signal });
    audio.addEventListener(
      "timeupdate",
      () => {
        this.currentTime = audio.currentTime;
        this.savePosition(false);
        this.update();
      },
      { signal },
    );
    audio.addEventListener(
      "ratechange",
      () => {
        this.rate = audio.playbackRate;
        this.update();
      },
      { signal },
    );
    audio.addEventListener("play", () => this.onPlay(), { signal });
    audio.addEventListener("playing", () => this.onPlaying(), { signal });
    audio.addEventListener(
      "waiting",
      () => {
        this.sounding = false;
        this.update();
      },
      { signal },
    );
    audio.addEventListener("pause", () => this.onPause(), { signal });
    audio.addEventListener("ended", () => this.onEnded(), { signal });
    audio.addEventListener("error", () => this.onError(), { signal });
    audio.addEventListener("canplay", () => this.onRecovered(), { signal });
    audio.addEventListener("loadeddata", () => this.onRecovered(), { signal });

    ui.play.addEventListener("click", () => this.toggle(), { signal });
    ui.miniPlay.addEventListener("click", () => this.toggle(), { signal });
    ui.speed.button.addEventListener("click", () => this.cycleSpeed(), { signal });
    ui.miniSpeed.button.addEventListener("click", () => this.cycleSpeed(), { signal });
    ui.miniSkip.button.addEventListener("click", () => this.seekTo(this.currentTime - SKIP_BACK), {
      signal,
    });
    ui.miniClose.addEventListener("click", () => this.dismissFab(), { signal });
    ui.retryButton.addEventListener("click", () => this.retry(), { signal });

    ui.scrubber.addEventListener(
      "input",
      () => {
        this.seekTo(ui.scrubber.valueAsNumber);
      },
      { signal },
    );
    ui.scrubber.addEventListener("keydown", (event) => this.onScrubberKeydown(event), { signal });

    /* The FAB stays while it holds focus (the showMini formula), and Escape
       inside it dismisses — the keyboard twin of the close button. */
    ui.mini.addEventListener(
      "focusin",
      () => {
        this.focusInMini = true;
        this.update();
      },
      { signal },
    );
    ui.mini.addEventListener(
      "focusout",
      (event: FocusEvent) => {
        if (!ui.mini.contains(event.relatedTarget as Node | null)) {
          this.focusInMini = false;
          this.update();
        }
      },
      { signal },
    );
    ui.mini.addEventListener(
      "keydown",
      (event: KeyboardEvent) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        this.dismissFab();
      },
      { signal },
    );

    /*
      The intent gate's second half: the card has EXITED THROUGH THE TOP.
      Not-intersecting alone is true below the fold too, where the card
      simply has not been read yet and a floating duplicate of a control the
      reader has not reached is clutter. boundingClientRect.top < 0 is what
      distinguishes "scrolled past it" from "not there yet" — preserve
      exactly.
    */
    if (typeof IntersectionObserver !== "undefined") {
      this.observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry === undefined) return;
          this.scrolledPast = !entry.isIntersecting && entry.boundingClientRect.top < 0;
          this.update();
        },
        { threshold: 0 },
      );
      this.observer.observe(this);
    }

    this.controller = {
      toggle: () => {
        this.toggle();
      },
      pauseForRival: () => {
        const rivalAudio = this.ui?.audio;
        /* Guarded: pausing an already-paused element fires no event and
           would leave the flag set to swallow the next real pause. */
        if (rivalAudio === undefined || rivalAudio.paused) return;
        this.yieldingToAnother = true;
        rivalAudio.pause();
      },
      isInside: (container) => container.contains(this),
    };
    this.unregister = registerInstance(this.controller);
  }

  /* -------------------------------------------------------------- strings */

  private resolveText(): void {
    /* mergeNarrationStrings, not a spread: an explicit `{ play: undefined }`
       — which Partial<NarrationStrings> permits — must never clobber a
       default with undefined and put "undefined" in an accessible name. The
       skin merges its served strings through the same helper. */
    this.text = mergeNarrationStrings(this.attrStrings, this.stringsOverride);
  }

  /** Re-stamps every static string after a late `strings` assignment; the
      dynamic ones (names, times) follow on the next update(). */
  private refreshText(): void {
    const ui = this.ui;
    if (ui === null) return;
    ui.hint.textContent = this.text.spaceHint;
    const label = ui.scrubber.labels?.[0];
    if (label !== undefined) label.textContent = this.text.scrubber;
    ui.miniLabel.textContent = format(this.text.miniGroup, { title: this.titleText });
    ui.miniCloseName.textContent = this.text.dismiss;
    ui.miniSkip.value.textContent = format(this.text.skipBackValue, { seconds: SKIP_BACK });
    ui.miniSkip.name.textContent = format(this.text.skipBack, { seconds: SKIP_BACK });
    ui.retryButton.textContent = this.text.retry;
    ui.directLink.textContent = this.text.failureLink;
    /* The failure sentence is four text nodes around two elements; rebuild
       the text nodes in place. */
    const nodes = Array.from(ui.failure.childNodes);
    for (const node of nodes) {
      if (node.nodeType === Node.TEXT_NODE) node.remove();
    }
    ui.failure.insertBefore(document.createTextNode(`${this.text.failureNote} `), ui.retryButton);
    ui.failure.insertBefore(
      document.createTextNode(` ${this.text.failureJoiner} `),
      ui.retryButton.nextSibling,
    );
    ui.failure.append(document.createTextNode(this.text.failureSuffix));
    this.drawn = emptyDrawn();
    this.update();
  }

  /* ------------------------------------------------------------- actions */

  private toggle(): void {
    const ui = this.ui;
    if (ui === null || this.failed) return;

    if (ui.audio.paused) {
      /*
        play() returns a promise that can reject, and state must not be
        flipped before finding out — a blocked or broken play would leave
        the button saying "Pause" over silence forever. State comes only
        from the element's events; the catch handles the refusal.
      */
      ui.audio.play().catch((error: unknown) => {
        /* An abort just means a pause landed first, which is what fast
           toggling does. */
        if (error instanceof DOMException && error.name === "AbortError") return;
        this.failed = true;
        this.announce(this.text.playFailed, true);
        this.update();
      });
    } else {
      ui.audio.pause();
    }
  }

  private seekTo(seconds: number): void {
    const ui = this.ui;
    if (ui === null || !this.hasDuration()) return;
    const next = Math.min(Math.max(seconds, 0), this.totalDuration);
    ui.audio.currentTime = next;
    /*
      Written to state as well rather than waiting for the next timeupdate:
      bound to the last REPORTED position, a dragged thumb keeps snapping
      backwards to wherever playback had last reported. Immediate state is
      what keeps the thumb under the pointer.
    */
    this.currentTime = next;
    this.update();
  }

  /**
   * The arrow and Page keys, upgraded from the range's one-percent step to
   * five and thirty seconds.
   *
   * THE HORIZONTAL ARROWS SWAP IN A RIGHT-TO-LEFT PLAYER, and that is a
   * restoration rather than an addition: this handler calls preventDefault,
   * so it REPLACES the range's own key handling, and the range's own key
   * handling already swaps. Measured in Chrome on the RTL fixture, an
   * untouched `<input type="range">` in `dir="rtl"` answered ArrowRight at
   * value 77 with 76 and three ArrowLefts with 79 — value increases toward
   * the LEFT, because the track's start is its right-hand end. The scrub
   * fill agrees: it is `inset-inline-start: 0` plus an `inline-size`, so it
   * grows leftward from the right edge in RTL. Intercepting with a fixed
   * "ArrowRight is forward" would make this the one control on an RTL page
   * whose thumb travels away from the key that moved it.
   *
   * The vertical arrows and the Page keys do NOT swap: the block axis is not
   * mirrored by `direction`, and up/forward, down/back is what the range
   * itself does in both directions.
   *
   * The direction is read from the scrubber at the moment of the press,
   * never cached (conventions §11.2) — a player can sit inside a quoted
   * passage in the other direction, and `dir` is settable on any subtree.
   */
  private onScrubberKeydown(event: KeyboardEvent): void {
    const rtl = this.ui !== null && getComputedStyle(this.ui.scrubber).direction === "rtl";
    const forwardKey = rtl ? "ArrowLeft" : "ArrowRight";
    const backKey = rtl ? "ArrowRight" : "ArrowLeft";

    const jump =
      event.key === forwardKey || event.key === "ArrowUp"
        ? SEEK_STEP
        : event.key === backKey || event.key === "ArrowDown"
          ? -SEEK_STEP
          : event.key === "PageUp"
            ? SEEK_STEP_LARGE
            : event.key === "PageDown"
              ? -SEEK_STEP_LARGE
              : 0;

    if (jump === 0) return;
    event.preventDefault();
    this.seekTo(this.currentTime + jump);
  }

  private nextRate(): number {
    const index = this.speeds.indexOf(this.rate);
    /* indexOf is -1 when the current rate came from outside the cycle (a
       ratechange the page performed); (-1 + 1) % n === 0 re-enters the
       cycle at the first configured speed, which is the graceful answer. */
    return this.speeds[(index + 1) % this.speeds.length] ?? this.rate;
  }

  private cycleSpeed(): void {
    const ui = this.ui;
    if (ui === null || this.failed) return;
    const target = this.nextRate();
    /* Belt-and-braces around a validated value: parseSpeeds bounds the cycle
       to [RATE_MIN, RATE_MAX], but the HTML spec still lets an engine throw
       NotSupportedError for a rate it cannot render, and an uncaught throw
       here would kill the click handler. Refusing silently is correct — the
       pill's name still describes the rate the element actually holds. */
    try {
      ui.audio.playbackRate = target;
    } catch {
      return;
    }
    this.announce(format(this.text.speedChanged, { rate: target }));
  }

  private retry(): void {
    const ui = this.ui;
    if (ui === null) return;
    /* Throw the failed load away and ask for the file again. */
    this.failed = false;
    ui.audio.load();
    this.update();
  }

  /*
    FAB dismissal (a capability the source lacked — its manual popover could
    not be closed at all). Hidden until the next explicit play action: the
    `play` handler clears the flag, so pressing play anywhere — card, space
    bar, lock screen — re-earns the floating control. Focus is walked back
    to the inline play button with preventScroll so a keyboard user gets a
    predictable next Tab stop without the viewport being yanked back to the
    card they deliberately scrolled away from.
  */
  private dismissFab(): void {
    const ui = this.ui;
    if (ui === null) return;
    this.fabDismissed = true;
    const active = document.activeElement;
    if (active !== null && ui.mini.contains(active)) {
      ui.play.focus({ preventScroll: true });
    }
    this.update();
  }

  /* ------------------------------------------------------- media events */

  private readDuration(): void {
    const ui = this.ui;
    if (ui === null) return;
    this.totalDuration = ui.audio.duration;
    this.maybeRestorePosition();
    this.update();
  }

  /*
    Claiming the page, arming the shortcut, and revealing the floating
    control all belong HERE rather than on `playing`, because all three are
    answers to the reader's ACTION: another narration has to stop the
    instant this one is asked for, not whenever the network gets around to
    it. The announcement is the one thing that does not: "Playing" said
    while the file is still downloading is simply untrue.
  */
  private onPlay(): void {
    this.playing = true;
    this.started = true;
    this.fabDismissed = false;
    this.announcePlayback = true;
    if (this.controller !== null) claimPlayback(this.controller);
    this.applyMediaSession();
    this.update();
  }

  private onPlaying(): void {
    this.sounding = true;
    this.update();
    if (!this.announcePlayback) return;
    this.announcePlayback = false;
    this.announce(this.text.playing);
  }

  private onPause(): void {
    this.playing = false;
    this.sounding = false;
    this.announcePlayback = false;
    this.savePosition(true);
    this.update();
    const yielded = this.yieldingToAnother;
    this.yieldingToAnother = false;
    /* Reaching the end fires pause and then ended; the ended message is
       better. A pause forced by a rival player is silent — the reader hears
       the player they actually operated. */
    if (yielded || this.ui?.audio.ended === true) return;
    this.announce(this.text.paused);
  }

  private onEnded(): void {
    this.playing = false;
    this.sounding = false;
    this.announcePlayback = false;
    if (this.persist) storageClear(this.storageKey);
    this.lastSavedSecond = -1;
    this.update();
    this.announce(this.text.ended);
  }

  private onError(): void {
    this.failed = true;
    this.playing = false;
    this.sounding = false;
    this.announcePlayback = false;
    this.update();
    this.announce(this.text.loadFailed, true);
  }

  /*
    A failure has to be able to end. `failed` latching forever would cost
    the reader the entire component over one dropped request on a file that
    answers 200 the next time. The element reports its own recovery:
    canplay/loadeddata fire once there is enough data to begin, which is
    precisely the condition the error message contradicts, so clearing here
    cannot hide a failure that is still true.
  */
  private onRecovered(): void {
    if (!this.failed) return;
    this.failed = false;
    this.update();
    this.announce(this.text.ready);
  }

  /* ---------------------------------------------------------- announcing */

  /*
    One polite region, and only for changes the reader cannot already hear.
    When focus is inside the player (the floating control included — it is a
    DOM child even while in the top layer), the control they just operated
    has a name that changed with it, and a live message on top of that is
    double speech. Playback position is never announced here: the scrubber
    owns that through aria-valuetext.
  */
  private announce(message: string, always = false): void {
    const ui = this.ui;
    if (ui === null) return;
    if (!always && this.contains(document.activeElement)) return;
    ui.live.textContent = message;
  }

  /* ------------------------------------------------------- persistence */

  private savePosition(force: boolean): void {
    if (!this.persist || this.storageKey === "") return;
    const second = Math.floor(this.currentTime);
    if (!force && second === this.lastSavedSecond) return;
    this.lastSavedSecond = second;
    /* Position zero CLEARS rather than silently skipping the write: a reader
       who deliberately seeks back to 0:00 and leaves has abandoned their
       place, and letting an earlier save survive would restore them next
       visit into the middle of a narration they explicitly reset. Seeking to
       the start behaves like a fresh start. */
    if (second <= 0) {
      storageClear(this.storageKey);
      return;
    }
    storageWrite(this.storageKey, second);
  }

  private maybeRestorePosition(): void {
    const ui = this.ui;
    if (ui === null || !this.persist || this.restored || !this.hasDuration()) return;
    this.restored = true;
    /* A bfcache restore or an already-running element keeps its own,
       truer position. */
    if (this.started || ui.audio.currentTime > 0.5) return;
    const saved = storageRead(this.storageKey);
    if (saved === null || saved <= 0) return;
    if (saved >= this.totalDuration - RESTORE_EPSILON) {
      /* Within a breath of the end means they finished; a "resume" into the
         outro is worse than a clean start. */
      storageClear(this.storageKey);
      return;
    }
    ui.audio.currentTime = saved;
    this.currentTime = saved;
    this.update();
  }

  /* -------------------------------------------------------- media session */

  /*
    Media Session wiring (a capability the source lacked): lock screens and
    hardware keys get the narration's title (and artwork when the attribute
    provides one) instead of a bare URL, and their transport keys drive THIS
    player. Applied at claim time, so on a page with several players the OS
    surface always describes the one the reader last started. Every call is
    wrapped: setActionHandler throws on action names an engine does not
    know, and the whole API is a bonus, never a dependency.
  */
  private applyMediaSession(): void {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    try {
      session.metadata = new MediaMetadata({
        title: this.titleText,
        ...(this.artworkUrl !== null && this.artworkUrl !== ""
          ? { artwork: [{ src: this.artworkUrl }] }
          : {}),
      });
    } catch {
      // MediaMetadata missing or artwork refused: text-only is fine too.
    }
    const bind = (action: MediaSessionAction, handler: MediaSessionActionHandler): void => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        // This engine does not support the action; the rest still bind.
      }
    };
    bind("play", () => {
      if (this.ui?.audio.paused) this.toggle();
    });
    bind("pause", () => {
      const sessionAudio = this.ui?.audio;
      if (sessionAudio !== undefined && !sessionAudio.paused) sessionAudio.pause();
    });
    bind("seekbackward", (details) => {
      this.seekTo(this.currentTime - (details.seekOffset ?? SKIP_BACK));
    });
    bind("seekforward", (details) => {
      this.seekTo(this.currentTime + (details.seekOffset ?? SKIP_BACK));
    });
  }

  private releaseMediaSession(): void {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    /* Only the instance the OS currently describes may clear it; a torn-down
       rival must not blank the metadata of the player still going. */
    if (this.controller === null || coordination().active !== this.controller) return;
    const session = navigator.mediaSession;
    try {
      session.metadata = null;
    } catch {
      // Best effort.
    }
    for (const action of ["play", "pause", "seekbackward", "seekforward"] as const) {
      try {
        session.setActionHandler(action, null);
      } catch {
        // Best effort.
      }
    }
  }

  /* -------------------------------------------------------------- syncing */

  /*
    Seed from the element rather than waiting only for its future events.
    The element is served HTML, so preload="metadata" starts fetching before
    this behaviour attaches, and on a warm connection loadedmetadata fires
    before a listener exists to hear it. Without this the scrubber sits
    disabled over a track whose length the browser already knows. It also
    covers a back/forward-cache restore, where the element comes back
    mid-track: `sounding` is seeded from readyState rather than left false,
    because left false an unpaused element producing sound would render as
    the waiting state — a card claiming to load a file it already finished.
  */
  private syncFromElement(): void {
    const ui = this.ui;
    if (ui === null) return;
    const { audio } = ui;
    this.totalDuration = audio.duration;
    this.currentTime = audio.currentTime;
    this.rate = audio.playbackRate;
    this.playing = !audio.paused;
    this.started = this.started || !audio.paused;
    this.sounding = !audio.paused && !audio.ended && audio.readyState >= audio.HAVE_FUTURE_DATA;
    if (audio.error !== null) this.failed = true;
  }

  private hasDuration(): boolean {
    return Number.isFinite(this.totalDuration) && this.totalDuration > 0;
  }

  /* --------------------------------------------------------------- render */

  /*
    The single writer. Every state change funnels through here, and every
    DOM write is diffed against the last-written value — the discipline the
    source applied to aria-valuetext (patch only when the spoken value
    changes, or a slider holding focus is re-announced four times a second),
    applied to every string this method touches.
  */
  private update(): void {
    const ui = this.ui;
    if (ui === null) return;

    const waiting = this.playing && !this.sounding && !this.failed;

    /*
      The only timer in the player, and it owns exactly one thing: whether
      the 400ms reveal delay has elapsed. It never decides whether the
      player is waiting — showWaiting is re-derived from live state below —
      so a stale timer cannot show a waiting state over a playing one, and
      a second wait starts its own delay from zero because the first one was
      cancelled the moment its gap closed.
    */
    if (!waiting) {
      if (this.waitTimer !== null) {
        clearTimeout(this.waitTimer);
        this.waitTimer = null;
      }
      this.revealWait = false;
    } else if (!this.revealWait && this.waitTimer === null) {
      this.waitTimer = setTimeout(() => {
        this.waitTimer = null;
        this.revealWait = true;
        this.update();
      }, BUFFER_REVEAL_DELAY);
    }

    const showWaiting = waiting && this.revealWait;
    const hasDuration = this.hasDuration();
    const progress = hasDuration ? Math.min(100, (this.currentTime / this.totalDuration) * 100) : 0;

    /* State attributes: the whole styling contract with narration.css.
       data-waiting carries the DELAYED fact on purpose — the stylesheet
       must never see a waiting state the reveal delay has not admitted. */
    this.setStateAttribute("data-playing", this.playing);
    this.setStateAttribute("data-sounding", this.sounding);
    this.setStateAttribute("data-waiting", showWaiting);
    this.setStateAttribute("data-failed", this.failed);

    /*
      aria-busy for exactly the request-to-sound gap (not the delayed
      reveal): it covers the period during which "Playing" has been earned
      but not announced, which is the condition under which AT is entitled
      to hold announcements back.
    */
    const busy = waiting ? "true" : "false";
    if (this.drawn.busy !== busy) {
      this.drawn.busy = busy;
      this.setAttribute("aria-busy", busy);
    }

    /* Play/pause names — both buttons, one fact. */
    const playLabel = this.playing ? this.text.pause : this.text.play;
    if (this.drawn.playLabel !== playLabel) {
      this.drawn.playLabel = playLabel;
      ui.playName.textContent = playLabel;
      ui.miniPlayName.textContent = playLabel;
    }

    const playDisabled = this.failed;
    if (this.drawn.playDisabled !== playDisabled) {
      this.drawn.playDisabled = playDisabled;
      ui.play.disabled = playDisabled;
      ui.speed.button.disabled = playDisabled;
    }

    /* The clock, for the eye; the spoken words, for the ear. */
    const nowText = clock(this.currentTime);
    if (this.drawn.timeNow !== nowText) {
      this.drawn.timeNow = nowText;
      ui.timeNow.textContent = nowText;
    }
    /* The served frontmatter duration holds the total's place until real
       metadata arrives, then the element's own number takes over. */
    const totalText = hasDuration ? clock(this.totalDuration) : (this.servedDuration ?? clock(0));
    if (this.drawn.timeTotal !== totalText) {
      this.drawn.timeTotal = totalText;
      ui.timeTotal.textContent = totalText;
    }

    const valueText = hasDuration
      ? format(this.text.positionOf, {
          current: spoken(Math.floor(this.currentTime), this.text),
          total: spoken(Math.floor(this.totalDuration), this.text),
        })
      : spoken(Math.floor(this.currentTime), this.text);
    if (this.drawn.valueText !== valueText) {
      this.drawn.valueText = valueText;
      ui.spokenTime.textContent = valueText;
      ui.scrubber.setAttribute("aria-valuetext", valueText);
    }

    const scrubMax = hasDuration ? String(this.totalDuration) : "100";
    if (this.drawn.scrubMax !== scrubMax) {
      this.drawn.scrubMax = scrubMax;
      ui.scrubber.max = scrubMax;
    }
    const scrubValue = String(this.currentTime);
    if (this.drawn.scrubValue !== scrubValue) {
      this.drawn.scrubValue = scrubValue;
      ui.scrubber.value = scrubValue;
    }
    const scrubDisabled = !hasDuration || this.failed;
    if (this.drawn.scrubDisabled !== scrubDisabled) {
      this.drawn.scrubDisabled = scrubDisabled;
      ui.scrubber.disabled = scrubDisabled;
    }

    /* Speed pills: visible value plus the full name naming the NEXT speed,
       so activation is never a surprise. */
    const next = this.nextRate();
    const speedValue = format(this.text.speedValue, { rate: this.rate });
    const speedName = format(this.text.speedButton, { rate: this.rate, next });
    if (this.drawn.speedValue !== speedValue || this.drawn.speedName !== speedName) {
      this.drawn.speedValue = speedValue;
      this.drawn.speedName = speedName;
      ui.speed.value.textContent = speedValue;
      ui.speed.name.textContent = speedName;
      ui.miniSpeed.value.textContent = speedValue;
      ui.miniSpeed.name.textContent = speedName;
    }

    /*
      Progress reaches CSS through the CSSOM rather than a style attribute:
      a hashed style-src CSP disables 'unsafe-inline' and with it every
      inline style attribute, while a CSSOM property write is not subject to
      that check. Set on the mini as well as the root only for
      belt-and-braces — the mini is a DOM child even while in the top layer,
      so it inherits the root's values regardless.
    */
    const progressText = `${progress}%`;
    if (this.drawn.progress !== progressText) {
      this.drawn.progress = progressText;
      const ringOffset = String(100 - progress);
      for (const node of [this as HTMLElement, ui.mini]) {
        node.style.setProperty("--blocks-narration-progress", progressText);
        node.style.setProperty("--blocks-narration-ring-offset", ringOffset);
      }
    }

    if (ui.failure.hidden !== !this.failed) ui.failure.hidden = !this.failed;

    /*
      The floating control: started AND scrolled past the top (or holding
      focus), AND not dismissed. Shown through the Popover API where it
      exists — display:none while closed keeps it out of the tab order and
      the accessibility tree — with the [data-open] attribute carrying the
      same fact for the fixed-position fallback and for the CSS transition.
      showPopover() is guarded with :popover-open (DECISIONS.md entry 7's
      lesson: calling it on an open popover throws InvalidStateError).
    */
    const showMini =
      this.started && !this.failed && !this.fabDismissed && (this.scrolledPast || this.focusInMini);
    if (this.drawn.miniOpen !== showMini) {
      this.drawn.miniOpen = showMini;
      /*
        Never hide the control out from under keyboard focus. focusInMini
        normally guarantees this, but `!this.failed` outranks it: a media
        error latching while the reader is inside the FAB closes it, and a
        hidden popover (or [data-open="false"] on the fallback path) is
        display:none — the browser would drop focus to <body> exactly when
        the failure note appears back at the off-screen card. Walk focus out
        first, as dismissFab() does (which is why this runs before the
        attribute flips and the popover hides). The inline play button is
        the normal home, but on the failure path this same pass has already
        disabled it, and focus() on a disabled button is a no-op — so the
        retry button (revealed just above) takes over: it is the action the
        failure asks for, and it puts a screen reader inside the sentence
        explaining what happened. preventScroll keeps the reading position
        either way. The drawn flag is already updated, so the focusout this
        causes re-enters update() harmlessly.
      */
      if (!showMini) {
        const active = document.activeElement;
        if (active !== null && ui.mini.contains(active)) {
          const target = ui.play.disabled ? ui.retryButton : ui.play;
          target.focus({ preventScroll: true });
        }
      }
      ui.mini.setAttribute("data-open", showMini ? "true" : "false");
      if (this.topLayer && ui.mini.isConnected) {
        if (showMini) {
          if (!ui.mini.matches(":popover-open")) ui.mini.showPopover();
        } else if (ui.mini.matches(":popover-open")) {
          ui.mini.hidePopover();
        }
      }
    }
  }

  private setStateAttribute(name: string, on: boolean): void {
    if (on) {
      if (!this.hasAttribute(name)) this.setAttribute(name, "");
    } else if (this.hasAttribute(name)) {
      this.removeAttribute(name);
    }
  }

  /* ------------------------------------------------------------- teardown */

  /*
    The full inverse of connectedCallback, run on disconnect: every
    listener, observer, and timer released, and the DOM restored to the
    served arrangement — controls attribute back on the audio, the head back
    in its served position, every built node removed, every stamped
    attribute lifted. A router that lifts this element out and re-inserts it
    therefore passes through served-complete and re-enhances cleanly; a
    router that discards it leaks nothing (the document keydown listener is
    reference-counted in the window registry and removed with the last
    instance).
  */
  private teardown(): void {
    const ui = this.ui;
    if (ui === null) return;

    this.aborter?.abort();
    this.aborter = null;
    this.observer?.disconnect();
    this.observer = null;
    if (this.waitTimer !== null) {
      clearTimeout(this.waitTimer);
      this.waitTimer = null;
    }
    this.releaseMediaSession();
    this.unregister?.();
    this.unregister = null;
    this.controller = null;

    /* An open popover is removed from the top layer by its own removal from
       the document; hide explicitly only if we are somehow still connected
       (an in-document move). */
    if (this.topLayer && ui.mini.isConnected && ui.mini.matches(":popover-open")) {
      ui.mini.hidePopover();
    }

    /* Put the served document back, in reverse order of the build. */
    if (ui.head.parentNode !== ui.headHome || ui.head.nextSibling !== ui.headAnchor) {
      const anchor =
        ui.headAnchor !== null && ui.headAnchor.parentNode === ui.headHome ? ui.headAnchor : null;
      ui.headHome.insertBefore(ui.head, anchor);
    }
    ui.inner.remove();
    ui.failure.remove();
    ui.hint.remove();
    ui.live.remove();
    ui.mini.remove();
    ui.audio.setAttribute("controls", "");

    this.style.removeProperty("--blocks-narration-progress");
    this.style.removeProperty("--blocks-narration-ring-offset");
    this.removeAttribute("role");
    this.removeAttribute("aria-labelledby");
    this.removeAttribute("aria-busy");
    this.removeAttribute("data-playing");
    this.removeAttribute("data-sounding");
    this.removeAttribute("data-waiting");
    this.removeAttribute("data-failed");
    this.removeAttribute("data-blocks-ready");

    this.ui = null;
    this.drawn = emptyDrawn();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-narration": BlocksNarration;
  }
}

/*
  Guarded define: an Astro component's <script> and a page template's runtime
  import can both pull this module into one page, and duplicate bundles can
  each carry a copy, while customElements.define throws on a second
  registration. First registrant wins; the id sequence and the coordination
  state are shared through the window registry either way, so instances
  upgraded by different copies still pause each other and share one space
  listener.

  NOTE for bundlers: this module's entire point when bare-imported is this
  side effect, so it MUST be listed in @blocks-md/core's package.json
  `sideEffects` — see DECISIONS.md entry 9 for the build that shipped
  without it.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksNarration);
  }
}

export default BlocksNarration;
