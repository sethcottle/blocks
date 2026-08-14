/*
  The behaviour behind <blocks-playground>: an editable single-file HTML/CSS/JS
  demo running in a SEALED sandboxed iframe, with the code that produced it
  underneath as tabbed, optionally editable panes, and a debounced re-render on
  every edit.

  WHAT THIS SCRIPT ADDS, stated as subtraction: a <blocks-playground> is
  already a correct, complete figure before this file loads. `srcdoc` is a
  plain HTML attribute, so the served preview is a real, live, sandboxed
  rendering with no script involved on the parent side at all, and the code
  shows as named, keyboard-scrollable <pre> blocks. What the script adds is
  EDITING — fields, a language picker, a run/reset flow — which is the only
  part that needs it. If this module never arrives, the playground is a
  finished figure, not a broken app (conventions §1).

  ==========================================================================
  THE SECURITY CONTRACT, which is part of the component's public API.

  Author-written demo code is treated as hostile. Not because the author is —
  it is a defence against the shape of the thing: a box that runs whatever
  HTML, CSS, and JavaScript is put in it, on someone else's page, editable by
  every reader. The first snippet pasted from a forum answer arrives with
  whatever that snippet does. Two independent mechanisms make that a non-event:

  1. The iframe's `sandbox` attribute, written ONLY by sandboxFor() below.
     It NEVER contains `allow-same-origin`, and that absence is the entire
     model: an `srcdoc` document normally inherits its parent's origin, so
     `srcdoc` + `allow-same-origin` would hand the framed code the parent
     realm — `parent.document`, cookies, localStorage, every credentialed
     API the page has. Without it the frame is a unique opaque origin that
     can reach none of that and throws on storage. `allow-scripts` appears
     only when the playground actually runs scripts, so a CSS demo executes
     nothing. Everything else is denied by omission: top-level navigation,
     popups, form submission, modal dialogs (no alert() trapping the page),
     pointer lock, downloads.

  2. A Content-Security-Policy <meta> inside the frame document itself:
     `default-src 'none'`. The frame makes no network request of any kind —
     no fetch, no XHR, no WebSocket, no remote image or font, no nested
     frame. A demo cannot phone home and cannot leak a reader's IP address
     to whatever a pasted snippet referenced.

  NO INPUT CAN WIDEN THE SANDBOX. The runtime rebuilds the frame document
  wholesale on every run and REWRITES the sandbox attribute from sandboxFor()
  in the same pass — it never reads the attribute back, so a hand-edited or
  consumer-scripted `sandbox="allow-same-origin"` is corrected at the next
  render rather than trusted. The widest state any input can produce is
  `allow-scripts`. Reader code executes only inside the frame: nothing here
  ever calls eval() or new Function() in the parent realm, and pane text
  travels into the frame only as srcdoc markup.

  The honest residue: a snippet that burns CPU in a loop, which no sandbox
  flag prevents. It is bounded by the fact that the frame owns no state worth
  destroying and dies with the next keystroke's rebuild.
  ==========================================================================

  THE TAB PROBLEM, which is the reason the editor half is careful. A textarea
  that swallows Tab for indentation is a keyboard trap (WCAG 2.1.2): a reader
  who tabs in can type but cannot leave. So the behaviour is layered and the
  safe layer is the default: Tab and Shift+Tab always move focus, until the
  reader turns indentation on with a checkbox they meet BEFORE the fields in
  the tab order; Escape while editing turns it back off, leaves focus where it
  is, and says so; and the rule is visible text that is every field's
  aria-describedby, so it is announced on focus as well as readable. Modifier
  chords (Ctrl+Tab, Cmd+Tab) pass through — they belong to the browser and the
  window manager.

  UNDO. Edits are applied with execCommand('insertText') rather than by
  assigning to `value`: deprecated, and still the only way to change a
  textarea without destroying its native undo stack. An editor where Ctrl+Z
  wipes everything the reader typed is worse than one with no Tab key at all.
  The setRangeText fallback exists for the day it is removed, and it loses
  undo, which is why it is the fallback.

  WHY THE LANGUAGE PICKER IS NOT @blocks-md/core/behaviors/tabs, though both
  implement the APG tabs pattern and share its decisions (automatic
  activation, wrap-around arrows, Home/End, a single-writer select()). Four
  concrete collisions, not a preference — recorded so nobody "deduplicates"
  this into a regression:

  1. <blocks-tabs> takes a tab's name from a panel HEADING's textContent. A
     playground pane's name span carries a visually hidden qualifier (", A
     counter") so two playgrounds on one page never offer four fields all
     called "HTML" — reading textContent would put the whole sentence in the
     tab.
  2. It hides the heading it copied. The pane name here is also the field's
     aria-labelledby target and carries the "read only" mark, so removing it
     from view outright would take the mark off screen and break the name.
  3. It requires real headings. These are three code panes inside a <figure>;
     giving each an <h4> would print "HTML" into the document outline of
     every page with a playground on it.
  4. It is a custom element bound to its own tag with its own served-markup
     contract; hosting one inside the playground would mean serving a fake
     <blocks-tabs> around panes that are not headed sections, breaking both
     components' guards at once.

  Where the two agree, they agree verbatim — including hidden="until-found"
  on the put-away panes (conventions §1) so find-in-page still reaches the
  read-only code, with a beforematch handler routing the browser's reveal
  through select().

  A CUSTOM ELEMENT, for the reason tabs.ts states at length: a view-transition
  router swaps the body without re-running bundled modules, and
  connectedCallback fires on whatever the swap inserted, every time — the
  platform's own upgrade machinery is the init-on-swap mechanism, so
  onPageLoad() from ./shared is deliberately not needed here.
  disconnectedCallback restores the SERVED arrangement wholesale (fields back
  to <pre>, picker removed, panes unhidden, the served srcdoc and sandbox
  restored), so an element a router moves passes through served-complete and
  re-enhances cleanly.

  OFF THE CRITICAL PATH. Enhancement is deferred until the playground is near
  the viewport (IntersectionObserver, 200px margin) and the main thread is
  idle. The source site deferred a dynamic import; in the kit the module is
  already on the page (it defines the element), so what is deferred is the
  DOM work — a page with six playgrounds builds zero editors until the reader
  approaches one. Until then the served figure is on screen and already live,
  because srcdoc needs no JavaScript to render.

  This module is consumed by BARE IMPORT for its customElements.define side
  effect, so it MUST be listed in @blocks-md/core's `sideEffects`
  (DECISIONS.md entry 9) — an optimizing bundler would otherwise drop the
  import and every playground would ship served-only with no error anywhere.
*/

import { windowRegistry } from "./shared.ts";

/* ==========================================================================
   PANES
   ========================================================================== */

export type PaneName = "html" | "css" | "js";

export type PlaygroundSource = Record<PaneName, string>;

/** Source order of the panes: structure before presentation before behaviour. */
export const PANE_ORDER: readonly PaneName[] = ["html", "css", "js"];

/* ==========================================================================
   STRINGS (conventions §6)

   Every human-readable string, overridable per component instance. The first
   six are rendered by the Astro skin as SERVED document text and reach the
   runtime through the served DOM (the pane label rides on
   data-blocks-pane-label, the read-only mark is copied off the pane's own
   mark element), so a translated served document produces translated tabs
   without the attribute round-trip. The rest are runtime-only. Values are
   flat {placeholder} templates — the surface survives a JSON round-trip
   through the `strings` attribute.
   ========================================================================== */

export interface PlaygroundStrings {
  /** Served by the Astro skin: accessible name of the whole figure. {title} */
  figureLabel: string;
  /** Served by the Astro skin: the preview frame's `title` attribute. {title} */
  previewTitle: string;
  /** Served by the Astro skin: pane names — also the runtime tabs' visible text. */
  paneHtml: string;
  paneCss: string;
  paneJs: string;
  /** Served by the Astro skin on read-only panes; copied onto their tabs.
      The runtime falls back to this value if the served mark is absent. */
  readOnly: string;
  /** Accessible name of the language picker (set with role=tablist). {title} */
  codeFor: string;
  /** The Tab rule, in visible text; every field's aria-describedby. Quotes
      the toggle's name — override both together. */
  helpText: string;
  /** The indentation checkbox's visible label. */
  toggleLabel: string;
  /** The reset button's visible text. */
  resetLabel: string;
  /** Polite status after switching indentation on. */
  indentOn: string;
  /** Polite status after switching indentation off. */
  indentOff: string;
  /** Polite status after a reset. */
  resetDone: string;
  /** Polite status when a reader types a script into a script-free playground. */
  scriptsBlocked: string;
  /** Assertive announcement for a runtime error from the frame. {message} */
  errorMessage: string;
  /** Wrapped around an unhandled promise rejection's reason before it fills
      errorMessage's {message} slot. The frame relays a machine kind flag,
      never prose (see RELAY), so this phrase stays overridable. {message} */
  rejectionMessage: string;
  /** Fallback when the frame reports an error without any message text. */
  scriptError: string;
}

export const defaultPlaygroundStrings: PlaygroundStrings = {
  figureLabel: "Code playground: {title}",
  previewTitle: "Preview: {title}",
  paneHtml: "HTML",
  paneCss: "CSS",
  paneJs: "JavaScript",
  readOnly: "read only",
  codeFor: "Code for {title}",
  helpText:
    "Tab moves focus, so you are never stuck in the code. " +
    'Switch on "Tab indents code" to insert two spaces with Tab instead, ' +
    "and press Escape while editing to switch it back off.",
  toggleLabel: "Tab indents code",
  resetLabel: "Reset code",
  indentOn: "Tab now inserts two spaces. Press Escape to give Tab back to focus.",
  indentOff: "Tab moves focus again.",
  resetDone: "Code reset.",
  scriptsBlocked: "This playground runs no JavaScript, so the script you added will not execute.",
  errorMessage: "Error: {message}",
  rejectionMessage: "Unhandled promise rejection: {message}",
  scriptError: "Script error",
};

/*
  The one legal way to merge string layers, shared by the behaviour and the
  Astro skin. A plain spread would let an explicit `{ helpText: undefined }` —
  which Partial<PlaygroundStrings> permits, and which conditional object
  building produces naturally — clobber a default with undefined and render
  the word "undefined" where help text should be. Only present string values
  on known keys override; later layers win. (Same contract as
  mergeNarrationStrings; DECISIONS.md entry 11.)
*/
export function mergePlaygroundStrings(
  ...layers: Array<Partial<PlaygroundStrings> | null | undefined>
): PlaygroundStrings {
  const merged: PlaygroundStrings = { ...defaultPlaygroundStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultPlaygroundStrings) bag[key] = value;
    }
  }
  return merged;
}

/** Substitutes {name} placeholders; unknown placeholders pass through.
    Exported because the Astro skin formats the two served templates. */
export function formatPlaygroundString(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = values[key];
    return value === undefined ? whole : String(value);
  });
}

/* ==========================================================================
   THE FRAME DOCUMENT

   Built in one place because it is built twice: once at build time in the
   Astro skin, for the `srcdoc` the page ships with, and again in the browser
   after every edit. Two implementations would drift, and the one that
   drifted would be the one nobody sees — the difference would only show
   between the frame a visitor lands on and the frame they get after their
   first keystroke.
   ========================================================================== */

export interface PlaygroundDocumentOptions {
  /** Whether the frame is allowed to execute anything at all. */
  scripts: boolean;
  /**
   * The effective theme the parent page is pinned to, or null when the page
   * follows the OS. Null is not "dark": it leaves the frame's own
   * `prefers-color-scheme` query answering, which is the only mechanism that
   * works with no JavaScript running on the parent side.
   */
  theme?: "light" | "dark" | null;
  /**
   * The frame document's `lang` — the language the DEMO CONTENT is written
   * in, which assistive technology inside the frame uses for pronunciation.
   * Defaults to "en". The strings surface cannot reach an attribute on
   * another document's root, so this travels as an option: the Astro skin
   * resolves it from its `lang` prop (falling back to the page locale), and
   * the runtime re-resolves it per render from the served `frame-lang`
   * attribute or the parent document's own `lang`.
   */
  lang?: string;
}

/**
 * The iframe's sandbox attribute — the ONLY writer of it, at build time and
 * at every runtime render.
 *
 * An empty string is the maximum restriction and is deliberate rather than a
 * missing value: `sandbox=""` applies every restriction there is, while
 * leaving the attribute off applies none. NEVER add `allow-same-origin`
 * here: an srcdoc document inherits the parent's origin, so that single
 * token would hand the framed code the parent realm — document, cookies,
 * storage, everything (see the module header).
 */
export function sandboxFor(scripts: boolean): string {
  return scripts ? "allow-scripts" : "";
}

/**
 * Does this source want to execute something?
 *
 * Used at build time to decide the sandbox, and at runtime to notice that a
 * reader has typed a script into a playground that was declared script-free.
 * A tag-name match rather than a parse: the question is only ever "should
 * this frame be allowed to run code", and the safe answer to an ambiguous
 * string is yes, which is what a loose match gives.
 */
export function containsScript(source: PlaygroundSource): boolean {
  return source.js.trim().length > 0 || /<script\b/i.test(source.html);
}

/*
  The frame's base stylesheet — the one place in the kit where colour values
  are written out as hex, and a documented exemption rather than a violation
  of conventions §2: the frame is a unique opaque origin that cannot see the
  parent's stylesheets, and its CSP (`default-src 'none'`) means it cannot
  fetch one either. So the eight values a demo actually needs are copied from
  packages/core/src/styles/tokens.css, which stays the source of truth — if
  the palette changes there, it changes here, and neither copy is edited by
  eye.

  WHAT IS COPIED IS THE KIT'S DEFAULTS — the `light-dark()` sitting in each
  bridged token's var() FALLBACK (--blocks-bg-ground → --ground,
  --blocks-bg-raised → --surface, and so on down the list). Those are the
  values the kit declares, so they are the only ones it can state a ratio for
  (conventions §2, DECISIONS 20.2: the bridge hands over the colour AND its
  measurement). A consumer who has bound the shadcn variables paints their own
  palette on the parent page and this frame does not follow it — see the
  residue at the end of the next section.

  WHY THE PARENT DOES NOT JUST HAND THE RESOLVED VALUES IN, which is the
  obvious way to delete this exemption outright. It is mechanically possible:
  getPropertyValue() on an unregistered custom property returns its token
  stream, so it would answer the literal string "light-dark(#0a0a0a, #fafafa)"
  rather than a colour, but a probe element carrying `color: var(--blocks-ink)`
  reads back a resolved rgb() — and the parent already rebuilds this entire
  document string on every render, so inlining eight resolved values is a few
  lines. It is still the wrong answer, for two reasons that are not
  preferences:

  1. THE SERVED FRAME HAS NO PARENT TO ASK. buildPlaygroundDocument runs at
     BUILD TIME in the Astro skin, for the `srcdoc` the page ships with —
     there is no DOM, no computed style, and no consumer page in existence
     yet. That srcdoc is the entire preview for a reader with JavaScript off
     (conventions §1) and the first one every other reader sees. Literals are
     required there whatever the runtime does, so the exemption survives
     either way; runtime resolution would ADD a second palette path rather
     than replace this one.

  2. IT WOULD MAKE THE TWO PATHS DISAGREE, which is the one thing this section
     exists to prevent (see its header). A reader would land on a frame
     painted in the kit's neutrals and watch it repaint into the host's
     palette on their first keystroke — an unexplained change inside the one
     box whose entire subject is what their edit just did.

  The residue is real and small: a consumer who has bridged their own shadcn
  variables gets a preview in the kit's neutrals rather than in their brand.
  A demo is the author's own document rather than a rendering of the host's
  theme, and a frame painted in a palette the kit cannot see would carry the
  ratios below while painting something else.

  Ratios: WCAG 2.x relative luminance, computed with
  packages/specimens/src/colour.ts against these exact hexes — the same
  arithmetic tokens.css and the specimen pages use, so the three cannot
  disagree. Text floor 4.5:1; focus and meaningful non-text 3:1.

    ink       light #0a0a0a — ground #ffffff 19.80:1 · surface #ffffff 19.80:1   AAA
              dark  #fafafa — ground #0a0a0a 18.97:1 · surface #171717 17.18:1   AAA
    ink-2     light #292929 — 14.55:1 · 14.55:1   dark #dbdbdb — 14.30:1 · 12.95:1   AAA
    ink-dim   light #4d4d4d —  8.45:1 ·  8.45:1   dark #bebebe — 10.65:1 ·  9.65:1   AAA
    accent    light #171717 — 17.93:1 · 17.93:1   dark #e5e5e5 — 15.72:1 · 14.23:1   AAA
              Also the frame's focus ring, whose floor is 3:1 (WCAG 1.4.11);
              both themes clear it by more than four times on either plane.
    accent-on light #fafafa on accent #171717 17.18:1 · dark #171717 on #e5e5e5 14.23:1   AAA
              The only thing that may sit on an accent fill: the accent is now
              the palette's deepest ink, so --ink on it is 1.10:1 / 1.21:1
              (DECISIONS 20.4).
    rule      light #e5e5e5 on ground 1.26:1 · dark #232323 on ground 1.26:1
              DECORATIVE HAIRLINE — no contrast floor is owed and none is
              claimed (conventions §2). A demo that carries meaning in a line
              alone is the demo's own bug.
    surface   light #ffffff on ground #ffffff 1.00:1 · dark #171717 on #0a0a0a 1.10:1
              IN LIGHT, SURFACE EQUALS GROUND, and that is shadcn's structure
              rather than a copying mistake: their light theme separates a card
              from the page with --border, not with a tint (DECISIONS 20.1). A
              demo that needs a visible card must draw its edge with --rule
              instead of relying on the fill. Decorative either way; the number
              is recorded so the equality is stated rather than discovered.

  Typefaces are the fallback stacks, not webfonts: fonts are same-origin
  files this document is not allowed to fetch. A demo renders in system-ui
  and a monospace — a cosmetic loss inside a box whose subject is behaviour.

  The reduced-motion block at the end is the frame page's own safety net,
  applied to the author's demo. The kit bans that catch-all from its OWN
  stylesheets as page-level policy (conventions §4) — and this IS the page
  level of the frame's page, which the parent's token system cannot reach. A
  demo whose subject is animation can override it, deliberately, in its own
  CSS.

  THE THEME MECHANISM, re-checked against these values rather than assumed,
  because the parent pins a theme by writing data-theme onto this document's
  root (buildPlaygroundDocument, below). Three blocks cover the three states
  the option can carry (`"light" | "dark" | null`), and the asymmetry is
  deliberate rather than a missing case:

    · the unconditional :root carries DARK, so a pinned `data-theme="dark"`
      is already correct and needs no block of its own;
    · the light media query is gated on :root:not([data-theme]), so a pin of
      EITHER value silences the reader's OS rather than fighting it;
    · :root[data-theme='light'] restates the light half, because with the
      media query gated out there is nothing else to displace the
      unconditional dark — and it wins on specificity (0,2,0 over 0,1,0)
      regardless of source order.

  Measured in a browser on the built srcdoc, all six combinations: under a
  dark OS and under a light one, unpinned follows the OS while pinned-light
  and pinned-dark hold their value. The body computes to ink rgb(10, 10, 10)
  on ground rgb(255, 255, 255) in light, and ink rgb(250, 250, 250) on ground
  rgb(10, 10, 10) in dark — the two pairs the 19.80:1 and 18.97:1 above are
  computed from, so those numbers describe pixels an engine actually paints.

  The mechanism is internal to this generated document and invisible to
  consumers; it does not re-introduce the selector-level theme plumbing
  DECISIONS.md entry 3 bans from the kit's own layers.
*/
const BASE = `
*,*::before,*::after{box-sizing:border-box}
:root{
color-scheme:dark;
--ground:#0a0a0a;--surface:#171717;
--ink:#fafafa;--ink-2:#dbdbdb;--ink-dim:#bebebe;
--rule:#232323;--accent:#e5e5e5;--accent-on:#171717;
--font-text:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;
--font-mono:ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,monospace;
}
@media (prefers-color-scheme:light){:root:not([data-theme]){
color-scheme:light;
--ground:#ffffff;--surface:#ffffff;
--ink:#0a0a0a;--ink-2:#292929;--ink-dim:#4d4d4d;
--rule:#e5e5e5;--accent:#171717;--accent-on:#fafafa;
}}
:root[data-theme='light']{
color-scheme:light;
--ground:#ffffff;--surface:#ffffff;
--ink:#0a0a0a;--ink-2:#292929;--ink-dim:#4d4d4d;
--rule:#e5e5e5;--accent:#171717;--accent-on:#fafafa;
}
html{background-color:var(--ground)}
body{
margin:0;padding:1rem;
background-color:var(--ground);color:var(--ink);
font-family:var(--font-text);font-size:1rem;line-height:1.5;
}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{
animation-duration:.01ms!important;animation-iteration-count:1!important;
transition-duration:.01ms!important;scroll-behavior:auto!important}}
`.trim();

/*
  Runs before the author's script, so it is in place to catch the author's
  script failing. A demo whose JavaScript throws is otherwise a box that
  quietly stops working, with the reason in a console the reader is not
  looking at.

  `parent.postMessage` with '*' is correct here and not a shortcut: the
  parent's origin is not knowable from an opaque-origin frame, so there is no
  useful value to pin. The check that matters happens on the receiving side,
  where the parent compares `event.source` against this frame's own
  contentWindow — window identity is exact where origin ("null", shared by
  every sandboxed frame on the internet) is not.

  The relay carries NO English: it posts a machine kind ('error' |
  'rejection') plus the raw message text — empty when the error has none —
  and the parent composes the announcement from its own (overridable)
  strings (errorMessage, rejectionMessage, scriptError), so the frame
  document contains nothing a translator would need to reach.
*/
const RELAY = `
(function(){
var send=function(k,m){try{parent.postMessage({__playground:'error',kind:k,message:String(m==null?'':m)},'*')}catch(e){}};
addEventListener('error',function(e){send('error',e.message||e.error||'')});
addEventListener('unhandledrejection',function(e){send('rejection',e.reason)});
})();
`.trim();

/**
 * `</script` inside the JavaScript pane would close the element early and
 * spill the rest of the source into the document as markup. Escaping the
 * slash is the standard transform and is invisible to the language: it only
 * ever appears inside a string or a regular expression, where the backslash
 * is dropped, and anywhere else it was already a syntax error.
 */
function fenceScript(js: string): string {
  return js.replace(/<\/(script)/gi, "<\\/$1");
}

/** The complete document for the preview frame, rebuilt wholesale each run. */
export function buildPlaygroundDocument(
  source: PlaygroundSource,
  options: PlaygroundDocumentOptions,
): string {
  const { scripts, theme = null, lang = "en" } = options;

  const csp = [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    "img-src data:",
    "font-src data:",
    scripts ? "script-src 'unsafe-inline'" : "script-src 'none'",
  ].join("; ");

  const themeAttribute = theme ? ` data-theme="${theme}"` : "";
  /* A lang is a BCP 47 tag, which never contains a quote — but this value
     can arrive from a document attribute, so the escape keeps a malformed
     one inside its own attribute rather than trusting the shape. */
  const langAttribute = (lang.trim() || "en").replace(/"/g, "&quot;");

  const body = [
    source.html,
    scripts ? `<script>${RELAY}</script>` : "",
    scripts && source.js.trim() ? `<script>${fenceScript(source.js)}</script>` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return [
    "<!doctype html>",
    `<html lang="${langAttribute}"${themeAttribute}>`,
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
    `<style>${BASE}</style>`,
    source.css.trim() ? `<style>${source.css}</style>` : "",
    "</head>",
    "<body>",
    body,
    "</body>",
    "</html>",
  ]
    .filter(Boolean)
    .join("\n");
}

/* ==========================================================================
   RUNTIME CONSTANTS
   ========================================================================== */

const TAG_NAME = "blocks-playground";

/* A debounce, not motion: long enough that a burst of typing produces one
   frame rebuild, short enough that a pause reads as immediate. Not composed
   from the motion tokens because it is not animation — reduced motion must
   not change how often the demo re-renders (conventions §3 governs motion,
   and this is I/O batching). */
const RENDER_DELAY = 400;

const INDENT = "  ";

/*
  Anything that already takes focus, which is APG's question before making a
  tabpanel focusable. A pane holds either a <textarea> or the served
  <pre tabindex="0">, so in practice the answer is always yes and no pane
  ever gets a second tab stop in front of its content. The check is kept
  because "in practice" is not a guarantee.
*/
const FOCUSABLE =
  "a[href],button,input,select,textarea,summary,iframe,audio[controls],video[controls],[contenteditable],[tabindex]";

/* Runtime-minted picker ids. A counter keyed on window through windowRegistry
   rather than module scope (conventions §5): two copies of core can share a
   page, and the sequence must stay single no matter which copy is asked. */
const idSequence = windowRegistry<string, number>("blocks-playground/id-sequence");

function nextGroup(): string {
  const next = (idSequence.get("next") ?? 0) + 1;
  idSequence.set("next", next);
  return `${TAG_NAME}-${next}`;
}

function parseStrings(raw: string | null): Partial<PlaygroundStrings> {
  if (raw === null || raw.trim() === "") return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") out[key] = value;
      }
      return out as Partial<PlaygroundStrings>;
    }
  } catch {
    // Fall through to the warning below.
  }
  console.warn(
    `[${TAG_NAME}] Ignoring an invalid strings attribute. Expected a JSON object of strings.`,
  );
  return {};
}

function isPaneName(value: string | null | undefined): value is PaneName {
  return value === "html" || value === "css" || value === "js";
}

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist, and
  `class X extends HTMLElement` throws at module-evaluation time. The Astro
  skin imports buildPlaygroundDocument from this very module during the
  build, so import-time safety is load-bearing here, not theoretical. The
  stand-in base is never instantiated there: connectedCallback only exists in
  a browser, and the guarded define below never runs without customElements.
*/
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

/* ==========================================================================
   PANE STATE
   ========================================================================== */

interface PaneState {
  name: PaneName;
  /** The served <section> — the one node in a pane that survives the swap. */
  section: HTMLElement;
  /** The served <pre>, kept (not cloned) so teardown can put it back. */
  block: HTMLPreElement;
  /** The replacement field, or null for a read-only pane. */
  field: HTMLTextAreaElement | null;
  /** The pane's visible name span (also the field's aria-labelledby target). */
  nameSpan: HTMLElement;
  original: string;
  read: () => string;
}

/* ==========================================================================
   THE ELEMENT
   ========================================================================== */

export class BlocksPlayground extends BaseElement {
  /* -- configuration, resolved at enhance --------------------------------- */
  private scripts = false;
  private labelText = "";
  private attrStrings: Partial<PlaygroundStrings> = {};
  private stringsOverride: Partial<PlaygroundStrings> | null = null;
  private text: PlaygroundStrings = { ...defaultPlaygroundStrings };

  /* -- served parts, found at connect ------------------------------------- */
  private frame: HTMLIFrameElement | null = null;
  private langs: HTMLElement | null = null;
  private tools: HTMLElement | null = null;
  private panesBox: HTMLElement | null = null;
  private help: HTMLElement | null = null;
  private status: HTMLElement | null = null;
  private alertBox: HTMLElement | null = null;

  /* -- wiring -------------------------------------------------------------- */
  private panes: PaneState[] = [];
  private cleanups: Array<() => void> = [];
  private proximity: IntersectionObserver | null = null;
  private cancelIdle: (() => void) | null = null;
  private renderTimer: number | null = null;
  private enhanced = false;
  private tabIndents = false;
  private lastTheme: "light" | "dark" | null = null;
  private frameLang = "en";
  private servedSrcdoc = "";

  /* -- runtime-built controls (for refreshText) ---------------------------- */
  private toggleInput: HTMLInputElement | null = null;
  private toggleLabelEl: HTMLLabelElement | null = null;
  private resetButton: HTMLButtonElement | null = null;

  /*
    Framework users set `strings` as a property, possibly before this class is
    defined (the upgrade race). The accessor stores the override; the
    own-property capture in enhance() re-routes a pre-upgrade set through it.
    Setting after enhancement re-resolves and repatches the static text, so
    localisation can arrive late without a rebuild.
  */
  get strings(): Partial<PlaygroundStrings> | null {
    return this.stringsOverride;
  }

  set strings(value: Partial<PlaygroundStrings> | null) {
    this.stringsOverride = value;
    if (this.enhanced) {
      this.resolveText();
      this.refreshText();
    }
  }

  connectedCallback(): void {
    /* Re-entrancy gates: `enhanced` for a post-upgrade re-connect that raced
       teardown, `proximity`/`cancelIdle` for a move that landed between
       observation and enhancement. disconnectedCallback clears all three, so
       a router move re-arms cleanly. */
    if (this.enhanced || this.proximity !== null || this.cancelIdle !== null) return;

    /*
      Every bail-out here and in enhance() leaves the document exactly as it
      was served, which is a complete figure: a live sandboxed preview over
      named, scrollable code blocks. That is what makes strictness affordable
      — refusing to upgrade costs editing, while upgrading anyway would build
      unnamed fields or a picker wired to nothing.
    */
    this.frame = this.querySelector<HTMLIFrameElement>(".blocks-playground__frame");
    this.langs = this.querySelector<HTMLElement>(".blocks-playground__langs");
    this.tools = this.querySelector<HTMLElement>(".blocks-playground__tools");
    this.panesBox = this.querySelector<HTMLElement>(".blocks-playground__panes");
    this.help = this.querySelector<HTMLElement>(".blocks-playground__help");
    this.status = this.querySelector<HTMLElement>(".blocks-playground__status");
    this.alertBox = this.querySelector<HTMLElement>(".blocks-playground__alert");

    this.labelText = (this.getAttribute("label") ?? "").trim();

    if (
      this.frame === null ||
      this.langs === null ||
      this.tools === null ||
      this.panesBox === null ||
      this.help === null ||
      this.status === null ||
      this.alertBox === null ||
      this.labelText === ""
    ) {
      return;
    }

    /*
      Deferral: enhance when the playground approaches the viewport AND the
      main thread has a gap. The idle timeout is the point — idle alone can
      be starved indefinitely on a busy page, and a reader who has scrolled
      to a playground is about to try typing in it.
    */
    const start = (): void => {
      this.cancelIdle = null;
      this.enhance();
    };

    const whenIdle = (): void => {
      if (typeof requestIdleCallback === "function") {
        const handle = requestIdleCallback(start, { timeout: 600 });
        this.cancelIdle = () => cancelIdleCallback(handle);
      } else {
        const handle = window.setTimeout(start, 1);
        this.cancelIdle = () => window.clearTimeout(handle);
      }
    };

    if (typeof IntersectionObserver === "undefined") {
      whenIdle();
      return;
    }

    this.proximity = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        this.proximity?.disconnect();
        this.proximity = null;
        whenIdle();
      },
      { rootMargin: "200px" },
    );
    this.proximity.observe(this);
  }

  disconnectedCallback(): void {
    this.teardown();
  }

  /* ------------------------------------------------------------ enhancement */

  private enhance(): void {
    if (this.enhanced || !this.isConnected) return;

    const frame = this.frame;
    const langs = this.langs;
    const tools = this.tools;
    const panesBox = this.panesBox;
    const help = this.help;
    if (frame === null || langs === null || tools === null || panesBox === null || help === null) {
      return;
    }

    /*
      PHASE ONE — collect and validate, before any mutation, so a malformed
      pane bails out with the served document untouched rather than half-built.
      `:scope >` and not a bare descendant query: a pane could legitimately
      contain something pane-shaped one day, and a descendant query would wire
      a tab to a box this picker does not own.
    */
    const sections = Array.from(
      panesBox.querySelectorAll<HTMLElement>(":scope > .blocks-playground__pane"),
    );
    if (sections.length === 0) return;

    interface Collected {
      name: PaneName;
      section: HTMLElement;
      block: HTMLPreElement;
      nameSpan: HTMLElement;
      label: string;
      editable: boolean;
    }

    const collected: Collected[] = [];
    for (const section of sections) {
      const name = section.getAttribute("data-blocks-pane");
      const block = section.querySelector<HTMLPreElement>(":scope > .blocks-playground__code");
      const nameSpan = section.querySelector<HTMLElement>(":scope > .blocks-playground__pane-name");
      const label = (section.getAttribute("data-blocks-pane-label") ?? "").trim();
      if (!isPaneName(name) || block === null || nameSpan === null || label === "") return;
      collected.push({
        name,
        section,
        block,
        nameSpan,
        label,
        editable: section.getAttribute("data-blocks-readonly") !== "true",
      });
    }

    this.scripts = this.hasAttribute("scripts");
    this.attrStrings = parseStrings(this.getAttribute("strings"));

    /* Upgrade race: a property set before define() landed on the instance
       itself, shadowing the prototype accessor. Re-route it. */
    if (Object.hasOwn(this, "strings")) {
      const own = (this as Record<string, unknown>).strings;
      delete (this as Record<string, unknown>).strings;
      if (own !== null && typeof own === "object") {
        this.stringsOverride = own as Partial<PlaygroundStrings>;
      }
    }
    this.resolveText();

    /* The exact bytes the page shipped with, kept so teardown can restore the
       served preview verbatim rather than rebuilding an approximation. */
    this.servedSrcdoc = frame.getAttribute("srcdoc") ?? "";

    const group = nextGroup();
    if (help.id === "") help.id = `${group}-help`;

    /* Fresh per-enhance state, so disconnect → reconnect starts clean. */
    this.tabIndents = false;
    this.panes = [];

    /*
      PHASE TWO — build. Editable panes swap their <pre> for a <textarea>;
      read-only panes stay exactly what the server sent — a named, scrollable
      block. Turning one into a disabled textarea would add a control that
      refuses to work, a worse answer than a paragraph that never claimed to.
    */
    for (const item of collected) {
      if (!item.editable) {
        const original = item.block.textContent ?? "";
        this.panes.push({
          name: item.name,
          section: item.section,
          block: item.block,
          field: null,
          nameSpan: item.nameSpan,
          original,
          read: () => original,
        });
        continue;
      }

      const original = item.block.textContent ?? "";
      const field = document.createElement("textarea");
      field.className = "blocks-playground__field";
      field.setAttribute("data-blocks-part", "playground-field");
      field.value = original;
      /* The <pre> carried its name via the pane-name span; the field points
         at the same span rather than swapping in a <label> — aria-labelledby
         names a form control exactly as well, and it keeps the served markup
         (and its visually hidden title qualifier) intact. */
      const labelledBy = item.block.getAttribute("aria-labelledby");
      if (labelledBy !== null) field.setAttribute("aria-labelledby", labelledBy);
      field.setAttribute("aria-describedby", help.id);
      field.spellcheck = false;
      field.setAttribute("autocapitalize", "off");
      field.setAttribute("autocorrect", "off");
      field.setAttribute("autocomplete", "off");
      field.rows = 3;

      field.addEventListener("keydown", this.onFieldKeyDown);
      field.addEventListener("input", this.scheduleRender);

      item.block.replaceWith(field);

      this.panes.push({
        name: item.name,
        section: item.section,
        block: item.block,
        field,
        nameSpan: item.nameSpan,
        original,
        read: () => field.value,
      });
    }

    this.cleanups.push(() => {
      for (const pane of this.panes) {
        if (pane.field === null) continue;
        pane.field.removeEventListener("keydown", this.onFieldKeyDown);
        pane.field.removeEventListener("input", this.scheduleRender);
        /* The served <pre> goes back — original text, original attributes —
           so a router-moved element re-enhances from served-complete. */
        pane.field.replaceWith(pane.block);
      }
    });

    /* -- the tools: the toggle BEFORE the fields in tab order, which is the
          Tab rule's requirement — a reader meets the switch on the way in,
          not after they are stuck.

          Built ONLY when at least one pane produced a field. An
          all-read-only playground (editable={[]}, a legitimate showcase
          shape) has nothing for the toggle to change or the reset to
          restore, and a control that does nothing is worse than no control —
          the skin's own rule. The help text describes fields, so it stays
          empty too (and the stylesheet keeps the empty footer out of the
          layout). The picker, theme push, and error relay still apply. ----- */

    const hasFields = this.panes.some((pane) => pane.field !== null);

    if (hasFields) {
      help.textContent = this.text.helpText;

      const toggleWrap = document.createElement("div");
      toggleWrap.className = "blocks-playground__toggle";
      toggleWrap.setAttribute("data-blocks-part", "playground-toggle");

      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.id = `${group}-tab-toggle`;

      const toggleLabel = document.createElement("label");
      toggleLabel.htmlFor = toggle.id;
      toggleLabel.textContent = this.text.toggleLabel;

      toggleWrap.append(toggle, toggleLabel);

      const reset = document.createElement("button");
      reset.type = "button";
      reset.className = "blocks-playground__reset";
      reset.setAttribute("data-blocks-part", "playground-reset");
      reset.textContent = this.text.resetLabel;

      tools.append(toggleWrap, reset);

      this.toggleInput = toggle;
      this.toggleLabelEl = toggleLabel;
      this.resetButton = reset;

      const onToggle = (): void => this.setTabIndents(toggle.checked);
      const onReset = (): void => {
        for (const pane of this.panes) {
          if (pane.field !== null) pane.field.value = pane.original;
        }
        this.render();
        this.setStatus(this.text.resetDone);
      };

      toggle.addEventListener("change", onToggle);
      reset.addEventListener("click", onReset);

      this.cleanups.push(() => {
        toggle.removeEventListener("change", onToggle);
        reset.removeEventListener("click", onReset);
        tools.replaceChildren();
        help.textContent = "";
        this.toggleInput = null;
        this.toggleLabelEl = null;
        this.resetButton = null;
      });
    }

    /* -- the language picker: after the tools, so the checkbox exists before
          anything can be selected, and before the ready flag, so the row is
          built by the time the stylesheet lays the card out as a tab set. -- */

    this.cleanups.push(this.buildPicker(group, langs, panesBox));

    /* -- the frame talking back ------------------------------------------- */

    /*
      Any document can post a message at this window, so the source check is
      the security boundary and not a formality. Origin cannot do that job:
      the frame is a unique opaque origin, so its `event.origin` is the
      string "null", which every other sandboxed frame on the internet also
      reports. Identity of the window object is exact.
    */
    const onMessage = (event: MessageEvent): void => {
      if (event.source !== frame.contentWindow) return;
      const data: unknown = event.data;
      if (typeof data !== "object" || data === null) return;
      if ((data as { __playground?: unknown }).__playground !== "error") return;

      const raw = String((data as { message?: unknown }).message ?? "").trim();
      const base = raw === "" ? this.text.scriptError : raw;
      /* The frame relays a machine kind, never prose (see RELAY): the words
         around a rejection's reason are composed HERE, from the overridable
         strings surface, so a translated parent produces a translated
         announcement. */
      const message =
        (data as { kind?: unknown }).kind === "rejection"
          ? formatPlaygroundString(this.text.rejectionMessage, { message: base })
          : base;

      /*
        ASSERTIVE, deliberately, and only for this one event (the audit's gap
        (a)). Everything else this component says is polite: confirmations of
        a state the reader just changed, which can wait for a gap. A runtime
        error from the frame is different in kind — the reader's own last
        keystroke killed the demo, the sandboxed frame has no console they
        can see, and a polite message can sit behind a screen reader working
        through the very code block being edited, so by the time it is
        spoken the reader has typed three more lines into a dead demo. This
        is the one interruption-worthy event a playground has; role="alert"
        on the served node is what makes the interruption happen.
      */
      this.setAlert(formatPlaygroundString(this.text.errorMessage, { message }));
    };

    window.addEventListener("message", onMessage);
    this.cleanups.push(() => window.removeEventListener("message", onMessage));

    /* -- the frame document's language -------------------------------------- */

    /*
      The demo content's language, for pronunciation by assistive technology
      inside the frame. The served `frame-lang` attribute (written by the
      skin from its lang prop or the page locale) wins; otherwise the parent
      document's own lang; "en" last. A served document WITHOUT the attribute
      was built saying "en", so when the resolved language disagrees, the
      arrival render below corrects it — the same shape as the theme
      correction.
    */
    const servedLang = (this.getAttribute("frame-lang") ?? "").trim();
    this.frameLang = servedLang || document.documentElement.lang.trim() || "en";

    /* -- theme ------------------------------------------------------------- */

    /*
      The frame carries its own `prefers-color-scheme` query, so a page that
      follows the OS needs nothing pushed and gets no rebuild. Only a PINNED
      theme has to travel: the kit's pinning mechanism is `color-scheme` on
      any ancestor (DECISIONS.md entry 3), which a sealed frame cannot see, so
      the effective value is read off this element's computed style and
      pushed in as the frame document's data-theme. Toggles are caught by
      watching root/body attributes (the overwhelmingly common place a theme
      class or attribute lands); a pin set elsewhere is still picked up at the
      next render, and the doc states that limit honestly.

      ONE CONSEQUENCE OF THE PALETTE BRIDGE, stated here because this is where
      it would be met. A consumer who switches themes with Tailwind's `.dark`
      CLASS and nothing else has moved their shadcn variables without moving
      `color-scheme` — a class cannot (DECISIONS.md entry 20.2) — so
      effectiveTheme() reads the unpinned `light dark`, answers null, and the
      frame keeps following the reader's OS while the page around it is dark.
      Nothing here can detect that: what the frame paints is the kit's own
      default palette, which follows `color-scheme` exactly as this check
      does, so the two agree in every state and disagree with the consumer's
      class together. The fix is the same one line that page needs anyway
      (`:root { color-scheme: light } .dark { color-scheme: dark }`), and with
      it present this reads the pin and pushes it like any other.
    */
    const themeWatcher = new MutationObserver(() => {
      if (this.effectiveTheme() !== this.lastTheme) this.render();
    });
    themeWatcher.observe(document.documentElement, { attributes: true });
    if (document.body !== null) themeWatcher.observe(document.body, { attributes: true });
    this.cleanups.push(() => themeWatcher.disconnect());

    const pinned = this.effectiveTheme();
    this.lastTheme = pinned;
    if (
      (pinned !== null &&
        pinned !==
          (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")) ||
      (servedLang === "" && this.frameLang !== "en")
    ) {
      /* The build could not know this page's pin (or, without a frame-lang
         attribute, its language), so the served frame disagrees with the
         page around it. The only cases that need a rebuild on arrival.
         (matchMedia read live, at the moment of use — never cached;
         conventions §3's discipline applied to a colour-scheme query.) */
      this.render();
    }

    /* -- ready: last, and the only thing the stylesheet reads -------------- */

    this.enhanced = true;
    this.setAttribute("data-blocks-ready", "");
    this.cleanups.push(() => {
      this.removeAttribute("data-blocks-ready");
      this.enhanced = false;
    });
  }

  /* -------------------------------------------------------------- teardown */

  private teardown(): void {
    this.proximity?.disconnect();
    this.proximity = null;
    this.cancelIdle?.();
    this.cancelIdle = null;
    if (this.renderTimer !== null) {
      window.clearTimeout(this.renderTimer);
      this.renderTimer = null;
    }

    for (const cleanup of this.cleanups.splice(0).reverse()) cleanup();

    /* Restore the served preview and its seal byte-for-byte, so the element
       passes through served-complete on its way to wherever the router is
       taking it. The sandbox is restored from sandboxFor(), never from a
       remembered attribute — the one writer, even here. */
    if (this.frame !== null && this.servedSrcdoc !== "") {
      this.frame.setAttribute("sandbox", sandboxFor(this.scripts));
      this.frame.setAttribute("srcdoc", this.servedSrcdoc);
    }

    this.setStatus("");
    this.setAlert("");
    this.panes = [];
    this.tabIndents = false;
    this.lastTheme = null;
    this.frameLang = "en";
  }

  /* ----------------------------------------------------------------- panes */

  private readSource(): PlaygroundSource {
    const source: PlaygroundSource = { html: "", css: "", js: "" };
    for (const pane of this.panes) source[pane.name] = pane.read();
    return source;
  }

  /* ---------------------------------------------------------------- status */

  private setStatus(message: string): void {
    if (this.status === null || this.status.textContent === message) return;
    this.status.textContent = message;
  }

  private setAlert(message: string): void {
    if (this.alertBox === null || this.alertBox.textContent === message) return;
    this.alertBox.textContent = message;
  }

  /* ------------------------------------------------------------- rendering */

  /** The page's effective theme pin, or null when it follows the OS. */
  private effectiveTheme(): "light" | "dark" | null {
    const scheme = getComputedStyle(this).getPropertyValue("color-scheme");
    const light = scheme.includes("light");
    const dark = scheme.includes("dark");
    if (light && !dark) return "light";
    if (dark && !light) return "dark";
    return null;
  }

  private render(): void {
    const frame = this.frame;
    if (frame === null) return;

    /* A direct render supersedes any pending debounced one. Without this, a
       status set right after a direct render — Reset's "Code reset.", the
       indentation confirmations — is wiped up to 400ms later when the stale
       timer fires and its render() empties the live regions, before a screen
       reader may have reached the message. */
    if (this.renderTimer !== null) {
      window.clearTimeout(this.renderTimer);
      this.renderTimer = null;
    }

    const source = this.readSource();

    /* Cleared before the rebuild rather than after it, so a stale error is
       gone the moment the code that caused it changes. Anything the new
       document has to say arrives on its own. (Emptying a live region
       announces nothing — only additions speak.) */
    this.setStatus("");
    this.setAlert("");

    this.lastTheme = this.effectiveTheme();

    /*
      Sandbox FIRST, then srcdoc, both on every render: the attribute is
      rewritten from sandboxFor() before the new document loads, so no
      hand-edited widening survives past one keystroke, and the document
      never runs under a wider policy than the one being set (see the module
      header — this pair is the security contract's runtime half).
    */
    frame.setAttribute("sandbox", sandboxFor(this.scripts));
    frame.srcdoc = buildPlaygroundDocument(source, {
      scripts: this.scripts,
      theme: this.lastTheme,
      lang: this.frameLang,
    });

    /* A reader can type a <script> into a playground whose author declared it
       script-free, in which case the sandbox will refuse to run it. Silence
       there would look like a broken demo, so it is stated — politely: the
       demo did not die, it declined. */
    if (!this.scripts && containsScript(source)) {
      this.setStatus(this.text.scriptsBlocked);
    }
  }

  private scheduleRender = (): void => {
    if (this.renderTimer !== null) window.clearTimeout(this.renderTimer);
    this.renderTimer = window.setTimeout(() => {
      this.renderTimer = null;
      this.render();
    }, RENDER_DELAY);
  };

  /* ---------------------------------------------------------------- editing */

  private insertText(field: HTMLTextAreaElement, insert: string): void {
    try {
      if (document.execCommand("insertText", false, insert)) return;
    } catch {
      /* Fall through to the assignment below. */
    }
    const { selectionStart, selectionEnd } = field;
    field.setRangeText(insert, selectionStart, selectionEnd, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }

  /** Applies a transform to every line the selection touches, whole lines only. */
  private lineWise(field: HTMLTextAreaElement, transform: (line: string) => string): void {
    const value = field.value;
    const start = value.lastIndexOf("\n", field.selectionStart - 1) + 1;

    /* A selection that ends exactly on a line break has not reached the next
       line, and indenting it would surprise anyone who selected by dragging
       down the left edge. */
    let from = field.selectionEnd;
    if (from > field.selectionStart && value[from - 1] === "\n") from -= 1;

    let end = value.indexOf("\n", from);
    if (end === -1) end = value.length;

    const block = value.slice(start, end);
    const next = block.split("\n").map(transform).join("\n");
    if (next === block) return;

    field.setSelectionRange(start, end);
    this.insertText(field, next);
    field.setSelectionRange(start, start + next.length);
  }

  private indent(field: HTMLTextAreaElement): void {
    const spans = field.value.slice(field.selectionStart, field.selectionEnd).includes("\n");
    if (spans) {
      this.lineWise(field, (line) => (line.trim() === "" ? line : INDENT + line));
      return;
    }
    this.insertText(field, INDENT);
  }

  private outdent(field: HTMLTextAreaElement): void {
    this.lineWise(field, (line) =>
      line.startsWith(INDENT) ? line.slice(INDENT.length) : line.replace(/^[ \t]/, ""),
    );
  }

  private onFieldKeyDown = (event: KeyboardEvent): void => {
    const field = event.currentTarget as HTMLTextAreaElement;

    if (event.key === "Escape" && this.tabIndents) {
      event.preventDefault();
      this.setTabIndents(false);
      return;
    }

    if (event.key !== "Tab" || !this.tabIndents) return;
    /* Ctrl+Tab and Cmd+Tab belong to the browser and the window manager. */
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    event.preventDefault();
    if (event.shiftKey) this.outdent(field);
    else this.indent(field);
  };

  private setTabIndents(next: boolean): void {
    this.tabIndents = next;
    if (this.toggleInput !== null) this.toggleInput.checked = next;
    this.setStatus(next ? this.text.indentOn : this.text.indentOff);
  }

  /* ---------------------------------------------------------------- picker */

  /**
   * Turns the run of panes into a tab set. Returns a teardown that puts the
   * served arrangement back exactly. Fewer than two panes is not a choice, so
   * no row is built and every pane stays visible under its own name — a tab
   * strip of one tab is a control that cannot be operated.
   */
  private buildPicker(group: string, host: HTMLElement, container: HTMLElement): () => void {
    const panes = this.panes;
    if (panes.length < 2) return () => {};

    /*
      hidden="until-found" only where the engine actually implements it
      (beforematch shipped with the attribute, so its handler property is the
      detect). Elsewhere the literal value would defeat BOTH hiding
      mechanisms at once: the UA's boolean [hidden] rule loses to the kit's
      own `display: grid` on panes (author declarations beat UA declarations
      at any specificity), the kit's boolean restatement deliberately skips
      the until-found form, and `content-visibility: hidden` is unknown to
      the same engines — so every pane would stay visible under a tablist
      claiming one is selected. Boolean hidden matches the restatement and
      hides correctly; find-in-page reveal is simply absent there, which is
      the honest degradation the doc records.
    */
    const hiddenValue = "onbeforematch" in document.documentElement ? "until-found" : "";

    /*
      THE NAME AND THE ROLE ARRIVE TOGETHER (the audit's gap (b)). The served
      HTML carries no aria-label on this strip: a label on a roleless <div>
      is inert at best and, worse, a second place for the wording to drift
      from what the runtime would build. One writer — this line — sets
      role="tablist" and its accessible name in the same breath, from the
      same strings surface, so there is no served/runtime mismatch to have.
      An aria-label rather than hidden text, for the reason tabs.ts records:
      the tabs themselves ARE the visible text of this group, and a name
      rendered as document text would print the question above its own
      answers.
    */
    host.setAttribute("role", "tablist");
    host.setAttribute(
      "aria-label",
      formatPlaygroundString(this.text.codeFor, { title: this.labelText }),
    );

    /*
      Opens on the first pane a reader can actually change, not the first in
      source order. `editable={["css"]}` is the usual shape of a real demo —
      the markup is pinned precisely so the question is about the CSS — and
      landing on a read-only block would make the one editable pane something
      the reader has to go and find. Falls back to the first pane when every
      pane is pinned, because then source order is the honest answer.
    */
    const opensOn = Math.max(
      panes.findIndex((pane) => pane.field !== null),
      0,
    );

    const tabs = panes.map((pane, index) => {
      const tab = document.createElement("button");
      /* Inside a <figure> in an <article>, so without this it is a submit
         button the moment anything on the page grows a <form> around it. */
      tab.type = "button";
      tab.className = "blocks-playground__lang";
      tab.setAttribute("data-blocks-part", "playground-lang");
      tab.id = `${group}-tab-${index}`;
      tab.setAttribute("role", "tab");
      if (pane.section.id === "") pane.section.id = `${group}-panel-${index}`;
      tab.setAttribute("aria-controls", pane.section.id);
      tab.setAttribute("aria-selected", String(index === opensOn));
      /* The roving tabindex. Exactly one 0 in the group, so Tab enters the
         row once and the arrows move within it. */
      tab.tabIndex = index === opensOn ? 0 : -1;

      /* textContent, never innerHTML: the label came out of the document as a
         string, and putting a string back as markup is how a component
         becomes an injection point for its own content. */
      const word = document.createElement("span");
      word.textContent = pane.section.getAttribute("data-blocks-pane-label") ?? "";
      tab.append(word);

      /*
        The read-only mark moves onto the tab, because the tab is now the
        visible name and the mark has to be readable BEFORE a reader picks
        the pane and finds out by typing. The pane keeps its own copy for the
        accessible name of the block itself. The mark's text is copied from
        the pane's own served mark — document text, already translated if the
        document is — with the strings surface as the fallback for markup
        that lost it. Two blockified spans rather than one string, so the
        accessible name resolves to "CSS read only" and not "CSSread only":
        flex items are blockified, and name computation inserts a space at
        every block boundary.
      */
      if (pane.field === null) {
        const mark = document.createElement("span");
        mark.className = "blocks-playground__readonly";
        mark.setAttribute("data-blocks-part", "playground-readonly");
        const served = pane.nameSpan.querySelector<HTMLElement>(".blocks-playground__readonly");
        mark.textContent = served?.textContent?.trim() || this.text.readOnly;
        tab.append(mark);
      }

      host.append(tab);
      return tab;
    });

    panes.forEach((pane, index) => {
      const tab = tabs[index];
      if (tab === undefined) return; // Type-system guard; same length by construction.

      pane.section.setAttribute("role", "tabpanel");
      /* Named by its tab, which is the visible word for it. */
      pane.section.setAttribute("aria-labelledby", tab.id);

      if (pane.section.querySelector(FOCUSABLE) === null) pane.section.tabIndex = 0;

      /* until-found rather than bare hidden (conventions §1): a read-only
         pane's code stays reachable by find-in-page. setAttribute because
         the `hidden` IDL property can only write the boolean form; the
         value is feature-detected above. Editable panes lose nothing either
         way — find-in-page does not search a textarea's value — and gain
         consistency. */
      if (index !== opensOn) pane.section.setAttribute("hidden", hiddenValue);

      /* Find-in-page revealed this pane: the browser fires beforematch at
         the hidden region and lifts the attribute itself; select() brings
         the tab row and the previously shown pane along, so the widget
         agrees with what the reader can now see. No focus move: they are
         mid-search. Engines without until-found never fire this and the
         listener is inert. */
      const onBeforeMatch = (): void => select(index, false);
      pane.section.addEventListener("beforematch", onBeforeMatch);
      this.cleanups.push(() => pane.section.removeEventListener("beforematch", onBeforeMatch));

      /* The kit's own primitive rather than a copy of its declarations, so a
         pane name hidden here is hidden the same way every other visually
         hidden label in the kit is. It keeps naming the field either way:
         aria-labelledby does not care whether its target is on screen. */
      pane.nameSpan.classList.add("blocks-visually-hidden");
    });

    /* The stylesheet reads this and nothing else to lay the panes out as
       alternatives. Until this line the served arrangement is what the
       reader has, and it is a complete one. */
    container.setAttribute("data-blocks-tabbed", "");

    let current = opensOn;

    const select = (index: number, moveFocus: boolean): void => {
      const nextTab = tabs[index];
      const nextPane = panes[index];
      if (nextTab === undefined || nextPane === undefined) return;

      if (index !== current) {
        const prevTab = tabs[current];
        const prevPane = panes[current];
        if (prevTab !== undefined && prevPane !== undefined) {
          /*
            Never hide a pane out from under keyboard focus (the discipline
            DECISIONS.md entry 11 records for narration): in Safari a click
            does not focus the pressed button, so a reader who clicks a tab
            while their caret is in the outgoing pane's field would otherwise
            have focus silently dropped to <body>. Checked before the hide,
            acted on after, and only when this call is not already moving
            focus itself.
          */
          const focusWasInside = prevPane.section.contains(document.activeElement);

          prevTab.setAttribute("aria-selected", "false");
          prevTab.tabIndex = -1;
          prevPane.section.setAttribute("hidden", hiddenValue);

          nextTab.setAttribute("aria-selected", "true");
          nextTab.tabIndex = 0;
          nextPane.section.removeAttribute("hidden");

          current = index;

          if (focusWasInside && !moveFocus) nextTab.focus();
        }
      }

      /* A pointer press focuses the button itself (in most engines), so only
         the keyboard path asks for this. */
      if (moveFocus) nextTab.focus();
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      const index = tabs.indexOf(event.target as HTMLButtonElement);
      if (index < 0) return;

      /*
        The arrows name a place on the SCREEN, so in a right-to-left row the
        tab to the right of tab n is tab n minus one and the mapping swaps —
        APG's rule for a horizontal tablist, and the same swap <blocks-tabs>
        makes. Read from the row's own computed style at the moment of the
        press, never cached and never from the document: `dir` is settable on
        any subtree (conventions §11.2). Home and End do NOT swap; they mean
        first and last in the sequence, which is reading order either way.
      */
      const rtl = getComputedStyle(host).direction === "rtl";
      const after = (index + 1) % tabs.length;
      const before = (index - 1 + tabs.length) % tabs.length;

      let next: number;
      switch (event.key) {
        case "ArrowRight":
          next = rtl ? before : after;
          break;
        case "ArrowLeft":
          next = rtl ? after : before;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = tabs.length - 1;
          break;
        default:
          return;
      }

      /* Only for the four keys that were handled. Home and End would
         otherwise scroll the document out from under a reader choosing a
         pane. ArrowUp/ArrowDown are left alone so the page still scrolls
         from inside a component sitting mid-article. */
      event.preventDefault();
      select(next, true);
    };

    const onClick = (event: MouseEvent): void => {
      const tab = (event.target as HTMLElement).closest<HTMLButtonElement>(
        ".blocks-playground__lang",
      );
      if (tab === null) return;
      const index = tabs.indexOf(tab);
      if (index < 0) return;
      select(index, false);
    };

    host.addEventListener("keydown", onKeyDown);
    host.addEventListener("click", onClick);

    return () => {
      host.removeEventListener("keydown", onKeyDown);
      host.removeEventListener("click", onClick);
      container.removeAttribute("data-blocks-tabbed");
      host.removeAttribute("role");
      host.removeAttribute("aria-label");
      host.replaceChildren();

      for (const pane of panes) {
        pane.section.removeAttribute("role");
        pane.section.removeAttribute("aria-labelledby");
        pane.section.removeAttribute("tabindex");
        pane.section.removeAttribute("hidden");
        pane.nameSpan.classList.remove("blocks-visually-hidden");
      }
    };
  }

  /* ------------------------------------------------------------------ text */

  private resolveText(): void {
    /* mergePlaygroundStrings, not a spread: an explicit undefined must never
       clobber a default (see the helper). */
    this.text = mergePlaygroundStrings(this.attrStrings, this.stringsOverride);
  }

  /** Repatches the static text after a late `strings` assignment. Statuses
      are transient and correct themselves at their next event. */
  private refreshText(): void {
    if (this.help !== null && this.help.textContent !== "") {
      this.help.textContent = this.text.helpText;
    }
    if (this.toggleLabelEl !== null) this.toggleLabelEl.textContent = this.text.toggleLabel;
    if (this.resetButton !== null) this.resetButton.textContent = this.text.resetLabel;
    if (this.langs !== null && this.langs.getAttribute("role") === "tablist") {
      this.langs.setAttribute(
        "aria-label",
        formatPlaygroundString(this.text.codeFor, { title: this.labelText }),
      );
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-playground": BlocksPlayground;
  }
}

/*
  Guarded, because an Astro component's <script> and a page template's runtime
  import can both pull this module into one page — and duplicate bundles can
  each carry a copy — while customElements.define throws on a second
  registration. First registrant wins; the id sequence is shared through the
  window registry either way. Off the DOM there is no customElements and
  nothing to define, which is what makes this module safe for the Astro skin
  to import at build time for buildPlaygroundDocument.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksPlayground);
  }
}

export default BlocksPlayground;
