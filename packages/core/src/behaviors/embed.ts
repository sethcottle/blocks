/*
  The behaviour behind <blocks-embed>: ONE consent facade for every
  third-party frame — video players, design prototypes, maps, pens, and the
  generic application-in-an-iframe — generalized from the source system's
  YouTube and Figma facades into a single primitive with per-provider
  ADAPTERS that are data plus build-time URL derivation, never per-provider
  behaviours.

  WHAT SHIPS BEFORE THIS RUNS, and why nothing here is construction. The
  served HTML is a complete document (conventions §1): a self-hosted poster
  and a REAL control to the REAL destination — a form that GETs
  youtube.com/watch, or a link to the share URL where query params must
  survive (the adapter chooses; the asymmetry is adapter API, argued in
  adapters.ts). Before this module runs, while it is in flight, and forever
  if it fails, pressing the control reaches the content — that is the
  correct answer, not a consolation prize. Below the frame, in the SERVED
  markup, sit a plain-language disclosure and an escape-hatch link to the
  same destination: present in every state, including the one where this
  runtime built a frame and then died — built by the script it would be
  missing exactly when the reader most needs it.

  WHY A FACADE AT ALL. An <iframe src="third-party"> in the page is a
  request made on the reader's behalf, before they have expressed any
  interest, on a page they came to read. The facade does not ask until the
  reader asks: nothing loads from the provider — no preconnect either, on
  hover or otherwise, because an IP address and an SNI handshake handed over
  by someone who has only moved a pointer is still a disclosure. The poster
  is REQUIRED to be self-hosted (build guard): a thumbnail pulled from the
  provider would put the request back on page load with none of the payload
  and all of the disclosure.

  NAMES ARE REWRITTEN ONLY AFTER THE INTERCEPT ATTACHES (conventions §1.2).
  The served control says what it does — "Watch {title} on YouTube" — and is
  renamed to "Load {title} on this page" only once the click listener that
  makes that true is provably attached. A control whose name outlives its
  behaviour is worse than no enhancement. The name is a visually hidden
  SPAN, document text, so it survives machine translation (conventions §5);
  it names the CONTENT, not the medium, so a page with three embeds offers
  three titles rather than "Play, Play, Play".

  THE KEYBOARD-TRAP MITIGATION IS THE DEFAULT FOR EVERY PROVIDER, not a
  Figma special case — this is the generalization the primitive exists for.
  A cross-origin application (a prototype, a map, an editor) captures Tab
  and the arrow keys once focus is inside it, and nothing outside the frame
  can reach in and give them back (WCAG 2.1.2 is unfixable from out here).
  So the component does the three things it can, for every adapter:

  1. FOCUS NEVER MOVES INTO THE FRAME. On activation it goes to a close
     control built OUTSIDE the frame, first in the aside row under it, so
     entering the embed is always a deliberate keypress of the reader's
     own (Shift+Tab from the close control, or Tab down from the content
     above — the frame precedes the close control in the tab order), never
     a side effect of pressing a control that said it would load
     something. (The source's YouTube facade focused the player frame
     instead; that was defensible for a media player and still dropped
     focus into Google's keyboard model, so the generalization adopts the
     Figma discipline everywhere.)
  2. CLOSE/RESTORE EXISTS FOR EVERY ADAPTER — closing the source's YouTube
     gap ("activation is one-way… a blank frame and no visible control").
     The close control removes the frame, restores the facade, and returns
     focus to the control that started this. Escape does the same while
     focus is anywhere in the component OUTSIDE the frame (scoped to the
     element, not the document, so Escape near one embed cannot close
     another off-screen); inside the cross-origin frame it is unreachable,
     and the served disclosure says whose keyboard the frame answers to.
  3. THE WAY OUT IS IN THE HTML: the escape link ships server-rendered and
     survives every failure state.

  THE SWAP IS ANNOUNCED (WCAG 4.1.3) — closing the source Figma facade's
  gap: focus landing on "Close {title}" is a proxy, not an announcement. A
  served role="status" region speaks "{title} loaded…" when the poster
  becomes a frame and "{title} closed…" when it goes, composed from the
  overridable strings surface. Announcements happen only on reader-initiated
  swaps: a persisted-consent auto-upgrade at page load says nothing and
  moves no focus, because nothing the reader just did has changed.

  MODIFIED ACTIVATION PASSES THROUGH everywhere (closing the YouTube gap;
  the Figma runtime already did it): meta/ctrl/shift/alt and non-primary
  buttons are a request for the browser's own behaviour, so the intercept
  declines them and the served control does what it always did. The
  intercept listens for CLICK on the control — not the form's submit — so a
  modified Enter on the submit button carries its modifiers to the browser
  instead of being swallowed by a submit event that cannot see them.

  CONSENT PERSISTENCE IS OPT-IN AND DEFAULT OFF (`persist` attribute,
  presence-gated per HTML boolean semantics — DECISIONS.md entry 12).
  When enabled, an explicit activation stores one bit per CONSENT SCOPE
  (client-side localStorage only, nothing leaves the page), and later pages
  upgrade facades in that scope without a second press. The scope is the
  provider for the named adapters — their key maps 1:1 to an organization
  (YouTube is YouTube on every page) — but for the generic iframe adapter
  the provider string is literally "iframe" for EVERY generic embed, so a
  provider-keyed bit would alias unrelated third-party origins into one
  consent: agreeing to one persisted Storybook would silently auto-load
  every other persisted generic embed — arbitrary origins — on later
  pages, which is exactly the un-asked-for request the facade exists to
  prevent. So the skin emits a `consent-key` attribute scoped to the
  embedded ORIGIN for the generic adapter ("iframe:https://…"), and this
  runtime only reads it, falling back to the provider key where the build
  emitted none. Two hard limits:
  pressing close REVOKES the stored consent (the close control is the only
  revocation UI the reader has, and a privacy feature that cannot be undone
  is not one), and prefers-reduced-data/Save-Data vetoes every auto-upgrade
  — read LIVE at the moment of the check, never cached — because remembered
  consent is not consent to today's data budget. Explicit presses always
  work regardless. Every storage touch is wrapped for private-mode throws.

  RUNTIME NEVER CONSTRUCTS THIRD-PARTY URLS FROM AUTHOR STRINGS. The
  `embed-src` attribute was derived at build from a PARSED URL by the
  adapter (registry adapters.ts) and validated there; this file reads the
  result and puts it in a frame. innerHTML only ever receives a module
  constant (the close glyph); author text — the title — reaches the DOM
  through textContent, so a name containing an angle bracket is a name and
  not a parse.

  A CUSTOM ELEMENT, for the reason tabs.ts states at length: a
  view-transition router swaps the body without re-running bundled modules,
  and connectedCallback fires on whatever the swap inserted, every time.
  disconnectedCallback restores the served arrangement wholesale (frame
  out, facade visible, served name back), so an element a router moves
  passes through served-complete and re-enhances cleanly. No window
  registry and no document-level listeners exist here — a verified
  property, like annotated-image's: nothing mints ids and nothing binds
  outside the element, so duplicate bundles cannot double-bind.

  THE FACADE IS HIDDEN, NOT REMOVED, while a frame is up: activation
  appends the iframe and sets data-blocks-active, and the stylesheet hides
  the poster and control under that attribute (which only this runtime
  sets). The source facades stashed their children in a DocumentFragment
  instead; the kit deliberately keeps them in the DOM so that @media print
  can restore the served arrangement BY SPECIFICITY (conventions §1.4) —
  paper gets the poster and the provenance line, never a frame it cannot
  operate — and so close/restore can never lose the served nodes.

  This module is consumed by BARE IMPORT for its customElements.define side
  effect, so it MUST be listed in @blocks-md/core's `sideEffects`
  (DECISIONS.md entry 9) — an optimizing bundler would otherwise drop the
  import and every embed would ship served-only with no error anywhere.
*/

/* ==========================================================================
   STRINGS (conventions §6)

   Every human-readable string, overridable per instance. The first four are
   rendered by the Astro skin as SERVED document text (the control's name,
   the disclosure, the escape link); the rest are runtime-only. Adapters
   layer provider-flavoured defaults ("Watch {title} on YouTube") under the
   author's overrides through mergeEmbedStrings — the same helper the skin
   uses, so the two cannot drift. Values are flat {placeholder} templates
   ({title}, {provider}) so grammar survives translation, never
   concatenation; the surface survives a JSON round-trip through the
   `strings` attribute.
   ========================================================================== */

export interface EmbedStrings {
  /** Served: the activation control's accessible name before enhancement.
      It must describe what the control DOES un-enhanced: reach the real
      destination. {title} {provider} */
  openName: string;
  /** Served: the plain-language disclosure under the frame — who hosts the
      content and whose keyboard model applies inside it. {title} {provider} */
  note: string;
  /** Served: the escape-hatch link's visible text. {title} {provider} */
  escapeLabel: string;
  /** Served: visually hidden suffix inside the accessible name of every
      served link that opens a new tab — the escape link always, and the
      link-shaped activation control until enhancement (once the intercept
      attaches, that control loads the frame in place instead, so the
      stylesheet hides its copy under [data-blocks-ready]). A link that
      opens a new tab must say so.

      THE LEADING SPACE IS LOAD BEARING and must survive translation: the
      accessible name is the concatenation of the anchor's text nodes,
      several engines historically inserted no separator, and without it a
      reader hears "example.com(opens in a new tab)" as one word. It lives
      here rather than in the skin's markup, so one localized string is
      correct in every component that announces a new tab (the contract is
      written out in registry/src/astro/prose/strings.ts). */
  newTab: string;
  /** The control's name once the intercept is attached — what it now does.
      {title} {provider} */
  loadName: string;
  /** The runtime-built close control's text label. {title} {provider} */
  closeLabel: string;
  /** Status announcement when the poster becomes a frame. {title} {provider} */
  loaded: string;
  /** Status announcement when the frame is closed and the facade restored.
      {title} {provider} */
  closed: string;
}

export const defaultEmbedStrings: EmbedStrings = {
  openName: "Open {title} on {provider}",
  note: "Hosted by {provider}. Nothing is requested from {provider} until you load it; once loaded, keyboard behaviour inside the frame is {provider}'s, and the close control and this link stay outside it.",
  escapeLabel: "Open {title} on {provider}",
  newTab: " (opens in a new tab)",
  loadName: "Load {title} on this page",
  closeLabel: "Close {title}",
  /* "just after the frame": the frame precedes the close control in DOM
     and tab order, so the frame is one Shift+Tab BACK from the close
     control — an announcement saying "before" would send a reader Tabbing
     forward into the escape link while the frame sat behind them. */
  loaded: "{title} loaded. Focus is on its close control, just after the frame.",
  closed: "{title} closed. The poster and its control are back.",
};

/*
  The one legal way to merge string layers, shared by the behaviour, the
  adapters, and the Astro skin. A plain spread would let an explicit
  `{ note: undefined }` — which Partial<EmbedStrings> permits, and which
  conditional object building produces naturally — clobber a default and
  render an empty disclosure. Only present string values on known keys
  override; later layers win. (Same contract as mergeNarrationStrings and
  mergePlaygroundStrings; DECISIONS.md entry 11.)
*/
export function mergeEmbedStrings(
  ...layers: Array<Partial<EmbedStrings> | null | undefined>
): EmbedStrings {
  const merged: EmbedStrings = { ...defaultEmbedStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultEmbedStrings) bag[key] = value;
    }
  }
  return merged;
}

/** Substitutes {name} placeholders; unknown placeholders pass through.
    Exported because the Astro skin formats the served templates. */
export function formatEmbedString(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = values[key];
    return value === undefined ? whole : String(value);
  });
}

/* ==========================================================================
   RUNTIME CONSTANTS
   ========================================================================== */

const TAG_NAME = "blocks-embed";

/* Drawn here rather than referenced, because the close control is created
   after the page has rendered. Marked aria-hidden: the button's own text
   label is what gets announced. innerHTML only ever receives this module
   constant — author text never travels through markup. */
const CLOSE_GLYPH =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.4 5 5 6.4l5.6 5.6L5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6Z"/></svg>';

/* One bit per consent scope (the provider for named adapters; provider +
   embedded origin for the generic one — see the header), client-side only.
   Namespaced so nothing else in a consumer's storage can collide with it. */
const CONSENT_PREFIX = "blocks-embed/consent/";

/*
  Every storage touch is wrapped: localStorage throws in private modes and
  under storage-blocking settings, and a facade that crashed while
  remembering a preference would be a privacy feature costing the page
  (DECISIONS.md entry 10's discipline, applied here).
*/
function readConsent(scope: string): boolean {
  try {
    return window.localStorage.getItem(CONSENT_PREFIX + scope) === "1";
  } catch {
    return false;
  }
}

function writeConsent(scope: string): void {
  try {
    window.localStorage.setItem(CONSENT_PREFIX + scope, "1");
  } catch {
    /* Consent simply is not remembered; the facade still works per press. */
  }
}

function clearConsent(scope: string): void {
  try {
    window.localStorage.removeItem(CONSENT_PREFIX + scope);
  } catch {
    /* Nothing stored, nothing to forget. */
  }
}

/*
  LIVE, at the moment of the check, never cached (the same discipline
  conventions §3 demands for reduced motion, applied to the data
  preference): a reader can toggle data saving mid-session, and a stale
  answer would auto-load a third-party application at someone who just
  asked for less data. Vetoes AUTO-upgrades only — an explicit press is the
  reader spending their own budget on purpose.
*/
function dataSaverActive(): boolean {
  if (typeof navigator !== "undefined") {
    const connection = (navigator as { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData === true) return true;
  }
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    if (window.matchMedia("(prefers-reduced-data: reduce)").matches) return true;
  }
  return false;
}

function parseStrings(raw: string | null): Partial<EmbedStrings> {
  if (raw === null || raw.trim() === "") return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") out[key] = value;
      }
      return out as Partial<EmbedStrings>;
    }
  } catch {
    // Fall through to the warning below.
  }
  console.warn(
    `[${TAG_NAME}] Ignoring an invalid strings attribute. Expected a JSON object of strings.`,
  );
  return {};
}

/*
  Off the DOM (SSR, tests without a DOM) HTMLElement does not exist, and
  `class X extends HTMLElement` throws at module-evaluation time. The Astro
  skin imports the strings helpers from this very module during the build,
  so import-time safety is load-bearing here, not theoretical. The stand-in
  base is never instantiated there: connectedCallback only exists in a
  browser, and the guarded define below never runs without customElements.
*/
const BaseElement: typeof HTMLElement =
  typeof HTMLElement === "undefined" ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

/* ==========================================================================
   THE ELEMENT
   ========================================================================== */

export class BlocksEmbed extends BaseElement {
  /* -- served parts, found at connect ------------------------------------- */
  private stage: HTMLElement | null = null;
  private control: HTMLElement | null = null;
  private nameSpan: HTMLElement | null = null;
  private aside: HTMLElement | null = null;
  private statusBox: HTMLElement | null = null;

  /* -- runtime-built nodes -------------------------------------------------- */
  private frame: HTMLIFrameElement | null = null;
  private closer: HTMLButtonElement | null = null;

  /* -- state ---------------------------------------------------------------- */
  private servedName = "";
  private titleText = "";
  private providerName = "";
  private providerKey = "";
  private consentKey = "";
  private enhanced = false;
  private active = false;
  private attrStrings: Partial<EmbedStrings> = {};
  private stringsOverride: Partial<EmbedStrings> | null = null;
  private text: EmbedStrings = { ...defaultEmbedStrings };
  private cleanups: Array<() => void> = [];

  /*
    Framework users set `strings` as a property, possibly before this class
    is defined (the upgrade race). The accessor stores the override; the
    own-property capture in connectedCallback re-routes a pre-upgrade set
    through it. Setting after enhancement re-resolves and repatches the
    runtime-owned text (the served text belongs to the document and is not
    rewritten late).
  */
  get strings(): Partial<EmbedStrings> | null {
    return this.stringsOverride;
  }

  set strings(value: Partial<EmbedStrings> | null) {
    this.stringsOverride = value;
    if (this.enhanced) {
      this.resolveText();
      this.refreshText();
    }
  }

  connectedCallback(): void {
    /* connectedCallback fires again if the element is ever moved in the
       DOM, and wiring twice would intercept the same click twice. The
       enhanced flag is cleared by disconnectedCallback, so a router move
       re-arms cleanly. */
    if (this.enhanced) return;

    /*
      Every bail-out below leaves the document exactly as it was served,
      which is a complete and correct one: the control still reaches the
      real destination, the disclosure and escape link still render. That is
      what makes strictness affordable — refusing to upgrade costs the
      in-page frame, while upgrading anyway would rename a control to
      describe behaviour it does not have.
    */
    this.stage = this.querySelector<HTMLElement>(".blocks-embed__stage");
    this.control = this.querySelector<HTMLElement>(".blocks-embed__control");
    this.nameSpan = this.querySelector<HTMLElement>(".blocks-embed__name");
    this.aside = this.querySelector<HTMLElement>(".blocks-embed__aside");
    this.statusBox = this.querySelector<HTMLElement>(".blocks-embed__status");
    this.titleText = (this.getAttribute("frame-title") ?? "").trim();
    this.providerName = (this.getAttribute("provider-name") ?? "").trim();
    this.providerKey = (this.getAttribute("provider") ?? "").trim();
    /* The persistence scope. Emitted by the skin: the plain provider key
       for the named adapters, "iframe:{embedded origin}" for the generic
       one — whose provider string is "iframe" for EVERY generic embed, so
       keying on it would alias unrelated third-party origins into one
       consent bit (see the header). Derived at build like everything else
       the runtime reads; the provider key is only a fallback for markup
       the build did not emit. */
    this.consentKey = (this.getAttribute("consent-key") ?? "").trim() || this.providerKey;
    const embedSrc = (this.getAttribute("embed-src") ?? "").trim();

    const control = this.control;
    const nameSpan = this.nameSpan;

    if (
      this.stage === null ||
      control === null ||
      nameSpan === null ||
      this.aside === null ||
      this.statusBox === null ||
      this.titleText === "" ||
      embedSrc === ""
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
        this.stringsOverride = own as Partial<EmbedStrings>;
      }
    }
    this.resolveText();

    /*
      The intercept: CLICK on the control (the form's submit button, or the
      link), never the form's submit event — a submit event cannot see the
      modifiers that Enter carried, so intercepting it swallows exactly the
      passthrough this exists to preserve. A modified activation is a
      request for the browser's own behaviour: command/ctrl-click,
      shift-click, alt-click, and non-primary buttons all mean "the real
      destination, somewhere else", and a facade that swallowed them would
      be taking away the one interaction that was already working.
      (An unmodified preventDefault on the button's click also cancels the
      form submission — activation defaults run after click handlers.)
    */
    const onActivate = (event: MouseEvent): void => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      event.preventDefault();
      this.activate(true);
    };
    control.addEventListener("click", onActivate);
    this.cleanups.push(() => control.removeEventListener("click", onActivate));

    /*
      Escape closes the frame while focus is anywhere in THIS component
      outside it (the close control, the escape link, the figure). Scoped to
      the element, not the document: with two embeds on a page, Escape near
      one must not close the other. A keydown inside the cross-origin frame
      never reaches this listener — that limit is real, unreachable from out
      here, and the served disclosure states whose keyboard the frame
      answers to.
    */
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!this.active || event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      this.deactivate(true);
    };
    this.addEventListener("keydown", onKeyDown);
    this.cleanups.push(() => this.removeEventListener("keydown", onKeyDown));

    /*
      THE NAME, REWRITTEN LAST — only now that the intercept is provably
      attached (conventions §1.2). The served control still reaches the real
      destination and is still what runs if this listener somehow does not,
      which is why the rewrite waits until the listener exists. Restored
      verbatim on teardown so a router-moved element passes through
      served-complete.
    */
    this.servedName = nameSpan.textContent ?? "";
    nameSpan.textContent = this.formatted(this.text.loadName);
    this.cleanups.push(() => {
      nameSpan.textContent = this.servedName;
    });

    this.enhanced = true;
    this.setAttribute("data-blocks-ready", "");
    this.cleanups.push(() => {
      this.removeAttribute("data-blocks-ready");
      this.enhanced = false;
    });

    /*
      Persisted consent (default OFF; the attribute is presence-gated like
      every HTML boolean). Auto-upgrade only when the reader consented to
      THIS provider before, and never under data saving — checked live, at
      this moment, because remembered consent is not consent to today's
      data budget. Silent: no focus move and no announcement, because
      nothing the reader just did has changed.
    */
    if (
      this.hasAttribute("persist") &&
      this.consentKey !== "" &&
      readConsent(this.consentKey) &&
      !dataSaverActive()
    ) {
      this.activate(false);
    }
  }

  disconnectedCallback(): void {
    /* Restore the served arrangement wholesale: frame out, facade visible,
       served name back (via the cleanup queue), so the element re-enhances
       from served-complete wherever the router puts it. */
    this.deactivate(false);
    this.setStatus("");
    for (const cleanup of this.cleanups.splice(0).reverse()) cleanup();
    this.stage = null;
    this.control = null;
    this.nameSpan = null;
    this.aside = null;
    this.statusBox = null;
  }

  /* ------------------------------------------------------------ activation */

  private activate(userInitiated: boolean): void {
    const stage = this.stage;
    const aside = this.aside;
    if (this.active || stage === null || aside === null) return;

    const src = (this.getAttribute("embed-src") ?? "").trim();
    if (src === "") return;

    const iframe = document.createElement("iframe");
    /* Derived at build by the adapter from a PARSED URL and checked by the
       guards; nothing here constructs a third-party URL out of author
       input — it reads a string that was validated at build. */
    iframe.src = src;
    /* The only accessible name an iframe ever gets. Required by the build
       guard for exactly that reason, and worded there to name the content
       rather than the medium. */
    iframe.title = this.titleText;
    iframe.className = "blocks-embed__frame";
    iframe.setAttribute("data-blocks-part", "embed-frame");
    const allow = (this.getAttribute("frame-allow") ?? "").trim();
    if (allow !== "") iframe.allow = allow;
    /* The legacy attribute alongside the permissions-policy token, for
       engines that still gate the Fullscreen API on it. */
    if (/\bfullscreen\b/.test(allow)) iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";

    /* Appended beside the facade, never replacing it: the stylesheet hides
       the poster and control under [data-blocks-active] (set below), which
       is what lets @media print put the served arrangement back by
       specificity, and lets deactivate() restore it by removing one node
       and one attribute. */
    stage.append(iframe);
    this.frame = iframe;

    /*
      FOCUS DOES NOT GO INTO THE FRAME — for any provider. A cross-origin
      application captures Tab and the arrow keys, so focusing it would drop
      a keyboard reader straight into a trap they never chose to enter, as
      the direct result of pressing a control that said it would load
      something. Focus goes to the close control that has just appeared
      OUTSIDE the frame, first in the aside row — the nearest thing to the
      frame in both reading order and tab order. The reader is where they
      were, holding the way out, and entering the embed is a deliberate
      keypress of their own (the frame sits just before the close control
      in the tab order).
    */
    const closer = this.buildCloser();
    aside.prepend(closer);
    this.closer = closer;

    /* Focus BEFORE the facade control is display:none'd by the attribute
       below, so focus never transits <body>. */
    if (userInitiated) closer.focus();

    this.active = true;
    this.setAttribute("data-blocks-active", "");

    if (userInitiated) {
      /* The announcement the focus move alone is not (WCAG 4.1.3): screen
         reader users hear framing for the swap, not just "Close X,
         button". Auto-upgrades stay silent — nothing the reader just did
         has changed. */
      this.setStatus(this.formatted(this.text.loaded));
      if (this.hasAttribute("persist") && this.consentKey !== "") {
        writeConsent(this.consentKey);
      }
    }
  }

  private deactivate(userInitiated: boolean): void {
    if (!this.active) return;
    this.active = false;

    /* Facade back FIRST, so the control is visible and focusable before
       focus returns to it. */
    this.removeAttribute("data-blocks-active");

    /* Focus was on the close control, which is about to be removed, so it
       would fall to <body> and drop the reader out of the article. It goes
       back to the control that started this, which is also where they were
       before they pressed it. */
    if (userInitiated) this.control?.focus();

    this.frame?.remove();
    this.frame = null;
    this.closer?.remove();
    this.closer = null;

    if (userInitiated) {
      this.setStatus(this.formatted(this.text.closed));
      /* Closing REVOKES persisted consent: the close control is the only
         revocation UI the reader has, and a stored "load this provider
         without asking" bit that cannot be un-stored is not a privacy
         feature. The next activation re-stores it. */
      if (this.hasAttribute("persist") && this.consentKey !== "") {
        clearConsent(this.consentKey);
      }
    }
  }

  private buildCloser(): HTMLButtonElement {
    const button = document.createElement("button");
    /* Inside an <article>, so without this it is a submit button the moment
       anything on the page grows a <form> around it — and this component
       ships a real form for the form-control adapters. */
    button.type = "button";
    button.className = "blocks-embed__close";
    button.setAttribute("data-blocks-part", "embed-close");

    /* innerHTML only ever receives a module constant. The author's title
       reaches the DOM through textContent, never through markup, so a
       title containing an angle bracket is a name and not a parse. */
    button.innerHTML = CLOSE_GLYPH;

    const label = document.createElement("span");
    label.textContent = this.formatted(this.text.closeLabel);
    button.append(label);

    button.addEventListener("click", () => this.deactivate(true));
    return button;
  }

  /* ---------------------------------------------------------------- helpers */

  private formatted(template: string): string {
    return formatEmbedString(template, {
      title: this.titleText,
      provider: this.providerName,
    });
  }

  private setStatus(message: string): void {
    if (this.statusBox === null || this.statusBox.textContent === message) return;
    this.statusBox.textContent = message;
  }

  private resolveText(): void {
    /* mergeEmbedStrings, not a spread: an explicit undefined must never
       clobber a default (see the helper). */
    this.text = mergeEmbedStrings(this.attrStrings, this.stringsOverride);
  }

  /** Repatches the runtime-owned text after a late `strings` assignment.
      Served text (the disclosure, the escape link) belongs to the document
      and is not rewritten; statuses are transient and correct themselves
      at their next event. */
  private refreshText(): void {
    if (this.nameSpan !== null) {
      this.nameSpan.textContent = this.formatted(this.text.loadName);
    }
    const label = this.closer?.querySelector("span");
    if (label !== null && label !== undefined) {
      label.textContent = this.formatted(this.text.closeLabel);
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-embed": BlocksEmbed;
  }
}

/*
  Guarded, because an Astro component's <script> and a page template's
  runtime import can both pull this module into one page — and duplicate
  bundles can each carry a copy — while customElements.define throws on a
  second registration. First registrant wins. Off the DOM there is no
  customElements and nothing to define, which is what makes this module
  safe for the Astro skin to import at build time for the strings helpers.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksEmbed);
  }
}

export default BlocksEmbed;
