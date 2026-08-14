/*
  The behaviour behind <blocks-subscribe>: the in-article subscribe / gated
  offer form, in its three variants (newsletter, subscribe-to-unlock,
  get-the-report).

  WHAT SHIPS BEFORE THIS RUNS, and why nothing here is construction. The
  served HTML is a complete, working form (conventions §1): a real
  `<form action method="post">` with a real `<label>`, a real
  `type="email"` control, and a real submit button, pointed at an endpoint
  the CONSUMER configured. Before this module runs, while it is in flight,
  and forever if it fails, pressing the button POSTs to that endpoint and
  the browser's own navigation completes the flow — including the browser's
  own constraint validation, which this file only takes over once it can
  replace it with something better. That is the correct answer, not a
  consolation prize.

  SO WHAT DOES ENHANCEMENT ACTUALLY BUY? Four things, and they are the whole
  justification for this file existing at all (the alternative — a component
  with no behaviour, like outcome or link-list — was the starting
  assumption, and each of these had to earn its way past it):

  1. INLINE, ASSOCIATED, PERSISTENT VALIDATION MESSAGES. The platform's own
     invalid-field feedback is a transient bubble: it vanishes on scroll, it
     cannot be styled, it is not associated with the field by
     `aria-describedby`, it disappears the moment focus moves, and only one
     appears at a time. This file replaces it with document text in an
     element the field already points at — `aria-invalid` on the control,
     the message in its description, focus moved to the first offender —
     which is the same information in a form that survives being looked away
     from. `novalidate` is set HERE, at enhance time, and never in the
     served markup, so a reader whose script never arrives keeps the
     platform's version rather than losing validation entirely.

  2. THE READER KEEPS THEIR PLACE. A newsletter box halfway down an article
     costs a full page navigation to use, and the reader comes back to the
     top of a re-rendered document. The async submit removes that cost.

  3. SUCCESS AND FAILURE BECOME SAYABLE. A navigation's outcome is whatever
     page the endpoint decided to render. An async submit has an outcome
     this document can state, in one polite live region, in words the
     consumer wrote.

  4. THE FAILURE PATH DEGRADES BACK TO THE SERVED ONE. If the fetch fails at
     the network level — which is also what a cross-origin endpoint with no
     CORS headers looks like from here — this file does NOT report a failure
     the reader cannot act on. It falls back to `form.submit()`: the exact
     navigation the un-enhanced document would have performed. Enhancement
     that cannot complete hands the job back rather than eating it. (Offline
     is separated out first, because navigating a reader with no connection
     to a browser error page is worse than telling them.)

  WHAT THIS FILE DELIBERATELY DOES NOT DO, and no later pass may add:

  - It makes NO network request the consumer did not configure. The only
    request is to the form's own `action`, with the form's own fields, using
    the form's own method and encoding. No analytics ping, no third-party
    script, no pixel, no provider SDK, no preconnect, no "warm the endpoint"
    request on focus. A subscribe box that phones home is the defect this
    wave was chartered against.
  - It never REVEALS gated content. Gated text is absent from the served DOM
    because the server did not render it, and the only way it arrives is the
    server rendering it on a later request. This file has no unlock path, no
    hidden node to unhide, and no innerHTML sink to put a response body in.
    `variant="unlock"` therefore runs in `navigate` mode by contract (the
    build guard refuses `async` there): the reader's submit is validated and
    then handed to the browser, which is the only actor that can come back
    with a page containing the content.
  - It never disables the submit button to report a problem. `aria-disabled`
    marks the in-flight moment (and the intercept ignores repeat submits);
    the button keeps its name, keeps its tab stop, and never becomes the
    error channel. A disabled button tells a reader nothing about what to
    fix.

  THE ANNOUNCEMENT SPLIT, and why the same failure is not said twice. Field
  problems are announced by MOVING FOCUS to the field, whose description is
  now the message — the most reliable channel there is, and the one that
  also puts the reader where the fix happens. The live region carries the
  FORM-level fact instead ("Not sent. There is a problem with one of the
  fields below.", "Sending…", the success and failure sentences), which is a
  different sentence rather than a second copy of the same one. Both success
  and failure reach the live region; neither duplicates what focus already
  says. Polite, not assertive: every message in here answers something the
  reader just did, with focus already parked on the control they did it
  with (the playground's split — DECISIONS entry 13 — puts `role="alert"`
  only on errors the reader did not cause).

  NO COLOUR-ONLY STATE. Every state this file sets is carried by words
  first: the status text says what happened, the field's message says what
  to fix, `aria-invalid` says it to the accessibility tree. The stylesheet
  adds shape (a rail, a served glyph switched by `data-blocks-state`, a
  thicker field border) on top of that, never instead of it.

  A CUSTOM ELEMENT, for the reason tabs.ts states at length: a
  view-transition router swaps the body without re-running bundled modules,
  and connectedCallback fires on whatever the swap inserted, every time.
  disconnectedCallback restores the served arrangement wholesale —
  `novalidate` off, statuses emptied, error boxes re-hidden, `aria-invalid`
  lifted — so an element a router moves passes back through served-complete
  and re-enhances cleanly.

  This module is consumed by BARE IMPORT for its customElements.define side
  effect, so it MUST be listed in @blocks-md/core's `sideEffects`
  (DECISIONS.md entry 9) — an optimizing bundler would otherwise drop the
  import and every subscribe box would ship served-only with no error
  anywhere. That failure is invisible by design: the served document is a
  working form, so the page even looks intentional.

  THE CONTRACT WITH THE MARKUP is a set of explicit marks, never a guess at
  structure (a `querySelector("input")` would silently pick the wrong node
  the first time a consumer restructured their markup):

  - `[data-blocks-subscribe-form]`   the form. No mark, no behaviour.
  - `[data-blocks-subscribe-field]`  each validated control. Optionally
      carries `data-blocks-error="<id>"` (the box its message goes in),
      `data-blocks-error-missing` and `data-blocks-error-invalid` (the
      messages themselves, served as document data so the bundle holds no
      English for them — see the strings note below).
  - `[data-blocks-subscribe-error]`  a message box, served `hidden`, holding
      `[data-blocks-subscribe-error-text]`.
  - `[data-blocks-subscribe-status]` the served, empty `role="status"`
      region, holding `[data-blocks-subscribe-status-text]`.
  - `[data-blocks-subscribe-submit]` the submit control.

  AND THE CONTRACT WITH THE FORM ELEMENT IS ATTRIBUTES AND PROTOTYPES, NEVER
  IDL PROPERTIES. HTMLFormElement is `[LegacyOverrideBuiltIns]`: a control
  named `action` makes `form.action` return that INPUT rather than the URL,
  `<input name="submit">` makes `form.submit` an element that cannot be
  called, and `<input name="reset">` does the same to `form.reset`. Those are
  not exotic — `action` is the field name WordPress's admin-ajax.php
  requires, so the most ordinary consumer endpoint there is would otherwise
  steer this file's fetch at "[object HTMLInputElement]" and report a failure
  for a subscription that never left the page. The build guard refuses the
  colliding names (guards.ts has the list and the reason), and this file
  additionally never reads one: the endpoint, the method, and the encoding
  come from `getAttribute`, `novalidate` is toggled as an ATTRIBUTE, and
  submit/reset are invoked through `HTMLFormElement.prototype` so a
  hand-written form with no guard in front of it cannot break them either.
*/

import { windowRegistry } from "./shared.ts";

/* ==========================================================================
   STRINGS (conventions §6)

   Every human-readable string, overridable per instance. The first five are
   rendered by the Astro skin as SERVED document text; the three `error*`
   entries are served as data attributes ON THE FIELDS (so the field carries
   its own messages and this bundle holds no English for them — a field with
   no attribute falls back to the browser's own localized
   `validationMessage`, never to a string from here); the rest are
   runtime-only and travel through the `strings` attribute as JSON.

   Flat sentences rather than {placeholder} templates: nothing here needs to
   interpolate, and a template surface is a substitution sink that would
   have to be justified.
   ========================================================================== */

export interface SubscribeStrings {
  /** Served: the `<label>` on the email field. There is no placeholder-as-label
      anywhere in this component — the skin exposes no `placeholder` prop. */
  emailLabel: string;
  /** Served: an optional hint under the email field, associated by
      `aria-describedby`. Empty means no hint element is rendered at all. */
  emailHint: string;
  /** Served: the submit control's text. */
  submit: string;
  /** Served: the consent checkbox's label. Required (build guard) whenever a
      consent checkbox is rendered; empty otherwise. */
  consent: string;
  /** Served: the quiet line under the form — what you will do with the
      address, how to unsubscribe. Empty means no element. */
  fineprint: string;

  /** Served on the email field: the message when it is left blank. */
  errorEmailMissing: string;
  /** Served on the email field: the message when it is not an email address. */
  errorEmailInvalid: string;
  /** Served on the consent checkbox: the message when it is required and
      unticked. */
  errorConsentMissing: string;

  /** Runtime: the live region while the request is in flight. */
  submitting: string;
  /** Runtime: the live region on success, when the endpoint sent no message
      of its own. */
  success: string;
  /** Runtime: the live region when the endpoint answered with a failure
      status and no message of its own. */
  failure: string;
  /** Runtime: the live region when the browser reports no connection. Said
      instead of navigating, because a navigation with no network lands the
      reader on a browser error page having lost the article. */
  offline: string;
  /** Runtime: the FORM-level live-region line when a field is invalid. A
      different sentence from the field's own message, which focus is about
      to read — never a second copy of it. */
  invalidSummary: string;
}

export const defaultSubscribeStrings: SubscribeStrings = {
  emailLabel: "Email address",
  emailHint: "",
  submit: "Subscribe",
  consent: "",
  fineprint: "",

  errorEmailMissing: "Enter your email address.",
  errorEmailInvalid: "Enter an email address in the form name@example.com.",
  errorConsentMissing: "Tick this box to continue.",

  submitting: "Sending…",
  success: "Thanks. Check your inbox to confirm.",
  failure: "That did not send. Try again in a moment.",
  offline: "You appear to be offline. Nothing was sent — try again once you are back online.",
  invalidSummary: "Not sent. There is a problem with one of the fields below.",
};

/** The three shapes this component ships. */
export type SubscribeVariant = "newsletter" | "unlock" | "download";

/**
 * Per-variant string defaults, layered UNDER the author's overrides.
 *
 * Exported because the skin merges them at build time and this file merges
 * them at runtime; two copies of "Get the report" in two files is exactly
 * the drift the single strings surface exists to prevent.
 */
export const subscribeVariantStrings: Record<SubscribeVariant, Partial<SubscribeStrings>> = {
  newsletter: {},
  unlock: { submit: "Subscribe to keep reading" },
  download: {
    submit: "Get the report",
    success: "Thanks. Your download should start on its own.",
  },
};

/*
  The one legal way to merge string layers, shared by the behaviour and the
  Astro skin. A plain spread would let an explicit `{ submit: undefined }` —
  which Partial<SubscribeStrings> permits, and which conditional object
  building produces naturally — clobber a default and render a submit button
  with no text at all. Only present string values on known keys override;
  later layers win. (Same contract as mergeEmbedStrings and
  mergeNarrationStrings; DECISIONS.md entry 11.)
*/
export function mergeSubscribeStrings(
  ...layers: Array<Partial<SubscribeStrings> | null | undefined>
): SubscribeStrings {
  const merged: SubscribeStrings = { ...defaultSubscribeStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultSubscribeStrings) bag[key] = value;
    }
  }
  return merged;
}

/* ==========================================================================
   THE SUBMIT CALLBACK (the "bring your own client" half of backend-agnostic)

   Some consumers already have a typed client for their provider and would
   rather call it than post a form. They may — but never INSTEAD of the
   served endpoint. A handler is registered by name and looked up at submit
   time; if it is missing (not loaded yet, tree-shaken, a typo), the request
   goes to the form's `action` exactly as it would have. The action is a
   required prop precisely so that this can never be the only path.
   ========================================================================== */

/** What a handler may answer with. Returning nothing means "it worked". */
export interface SubscribeResult {
  ok: boolean;
  /** Shown in the live region instead of the default sentence. Trimmed and
      capped by the caller; it is the consumer's own copy either way. */
  message?: string;
}

export interface SubscribeSubmission {
  /** The form as served, so a handler can read anything it needs. */
  form: HTMLFormElement;
  /** Every string-valued field, by name — the same set the POST would carry. */
  values: Record<string, string>;
  /** Aborted when the element is disconnected mid-flight. */
  signal: AbortSignal;
}

/**
 * A consumer's own submit transport.
 *
 * The return type is a required {@link SubscribeResult} rather than
 * `SubscribeResult | void`: a union with `void` in it is genuinely confusing
 * to read (is "nothing" a success or an abstention?), and answering
 * `{ ok: true }` costs one line. The RUNTIME is forgiving anyway — a
 * JavaScript consumer whose handler falls off the end is treated as a
 * success — so this is a contract the types state and the behaviour does not
 * punish.
 */
export type SubscribeHandler = (
  submission: SubscribeSubmission,
) => Promise<SubscribeResult> | SubscribeResult;

const HANDLER_REGISTRY = "blocks-subscribe/handlers";

/**
 * Registers a submit callback under a name that markup can point at with
 * `handler="<name>"`.
 *
 * Window-keyed (conventions §5) so a page carrying two copies of core — a
 * site bundle plus an island bundle, or two majors mid-migration — resolves
 * one registry rather than two.
 *
 * @returns a disposer that unregisters this exact handler (and is a no-op if
 * something else has since claimed the name).
 */
export function registerSubscribeHandler(name: string, handler: SubscribeHandler): () => void {
  const handlers = windowRegistry<string, SubscribeHandler>(HANDLER_REGISTRY);
  handlers.set(name, handler);
  return () => {
    if (handlers.get(name) === handler) handlers.delete(name);
  };
}

/* ==========================================================================
   RUNTIME
   ========================================================================== */

const TAG_NAME = "blocks-subscribe";

/** Longest endpoint-supplied message this will render. Consumer copy, not
    hostile input — but an unbounded string in a live region is an
    announcement nobody can interrupt, so it is capped and inserted as
    textContent, never as markup. */
const MESSAGE_LIMIT = 300;

type StatusState = "busy" | "success" | "error";

function parseStrings(raw: string | null): Partial<SubscribeStrings> {
  if (raw === null || raw.trim() === "") return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (typeof value === "string") out[key] = value;
      }
      return out as Partial<SubscribeStrings>;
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

/** Everything teardown needs, plus the served state it has to put back. */
interface Attached {
  form: HTMLFormElement;
  fields: HTMLElement[];
  status: HTMLElement | null;
  statusText: HTMLElement | null;
  submitControl: HTMLElement | null;
  /** Whether the served form already carried `novalidate`. If it did, this
      file did not add it and must not remove it. */
  servedNoValidate: boolean;
  aborter: AbortController;
  /** In-flight request, aborted on disconnect. */
  flight: AbortController | null;
}

export class BlocksSubscribe extends BaseElement {
  private attached: Attached | null = null;
  private attrStrings: Partial<SubscribeStrings> = {};
  private stringsOverride: Partial<SubscribeStrings> | null = null;
  private text: SubscribeStrings = { ...defaultSubscribeStrings };
  private busy = false;
  /** Pending re-announcement of an unchanged sentence. See restate(). */
  private restateTimer: ReturnType<typeof setTimeout> | null = null;

  /*
    Framework users set `strings` as a property, possibly before this class
    is defined (the upgrade race). The accessor stores the override; the
    own-property capture in connectedCallback re-routes a pre-upgrade set
    through it. Statuses are transient, so a late set simply applies to the
    next announcement — served text belongs to the document and is never
    rewritten from here.
  */
  get strings(): Partial<SubscribeStrings> | null {
    return this.stringsOverride;
  }

  set strings(value: Partial<SubscribeStrings> | null) {
    this.stringsOverride = value;
    this.resolveText();
  }

  connectedCallback(): void {
    /* connectedCallback fires again whenever the element is moved in the
       DOM, and attaching twice would leave two submit listeners racing. */
    if (this.attached !== null) return;

    const form = this.querySelector<HTMLFormElement>("[data-blocks-subscribe-form]");
    /* No form, no behaviour, no complaint. The served markup is a complete
       document on its own and the only thing lost is the upgrade; guards
       refuse this shape at build time where they can see it. */
    if (form === null) return;

    this.attrStrings = parseStrings(this.getAttribute("strings"));

    /* Upgrade race: a property set before define() landed on the instance
       itself, shadowing the prototype accessor. Re-route it. */
    if (Object.hasOwn(this, "strings")) {
      const own = (this as Record<string, unknown>).strings;
      delete (this as Record<string, unknown>).strings;
      if (own !== null && typeof own === "object") {
        this.stringsOverride = own as Partial<SubscribeStrings>;
      }
    }
    this.resolveText();

    const fields = Array.from(this.querySelectorAll<HTMLElement>("[data-blocks-subscribe-field]"));
    const status = this.querySelector<HTMLElement>("[data-blocks-subscribe-status]");

    const aborter = new AbortController();
    const { signal } = aborter;

    form.addEventListener(
      "submit",
      (event) => {
        this.onSubmit(event);
      },
      { signal },
    );

    /*
      A message clears the moment the reader has fixed what it was about
      (WCAG 3.3.1 is about telling them; leaving a corrected field marked
      invalid is telling them something false). Both event names, because
      the two control types this component ships report differently: `input`
      for the text field, `change` for the checkbox.
    */
    for (const field of fields) {
      const clear = () => {
        this.clearIfValid(field);
      };
      field.addEventListener("input", clear, { signal });
      field.addEventListener("change", clear, { signal });
    }

    this.attached = {
      form,
      fields,
      status,
      statusText: status?.querySelector<HTMLElement>("[data-blocks-subscribe-status-text]") ?? null,
      submitControl: this.querySelector<HTMLElement>("[data-blocks-subscribe-submit]"),
      servedNoValidate: form.hasAttribute("novalidate"),
      aborter,
      flight: null,
    };

    /*
      THE ONE ATTRIBUTE THIS FILE ADDS TO THE FORM, and it is added HERE
      rather than served for a reason that is the whole progressive-
      enhancement invariant in one line: `novalidate` in the markup would
      remove the platform's validation from every reader whose script never
      arrives, in exchange for replacement messages they will never see.
      Suppressing the platform is only legitimate at the moment something
      better is provably attached (conventions §1.2).

      Set as an ATTRIBUTE rather than through `form.noValidate`, for the
      reason the header gives: a control named `noValidate` shadows the IDL
      property with a non-writable named property, and the assignment throws
      in strict mode — taking the whole enhancement down at connect time.
      An attribute cannot be shadowed.
    */
    form.setAttribute("novalidate", "");

    this.setAttribute("data-blocks-ready", "");
  }

  disconnectedCallback(): void {
    const attached = this.attached;
    if (attached === null) return;
    this.attached = null;

    attached.aborter.abort();
    attached.flight?.abort();
    this.cancelRestate();
    this.busy = false;

    /*
      The full inverse, so the element leaves in the state the document
      shipped it in and re-enhances cleanly if a router puts it back.

      Written against the LOCAL `attached` rather than through setStatus and
      setBusy, and that is not a style preference: both of those read
      `this.attached`, which is already null by the time teardown runs, so
      routing the restore through them silently skipped it — a swapped-out
      element kept its "You appear to be offline" line and its
      data-blocks-state, and a router that put it back re-enhanced it under a
      stale announcement about a request that no longer existed. Found by
      measuring the DOM after a remove(), not by reading the code.
    */
    if (!attached.servedNoValidate) attached.form.removeAttribute("novalidate");
    for (const field of attached.fields) {
      this.clearField(field);
    }
    if (attached.status !== null) {
      attached.status.removeAttribute("data-blocks-state");
      (attached.statusText ?? attached.status).textContent = "";
    }
    attached.submitControl?.removeAttribute("aria-disabled");

    this.removeAttribute("data-blocks-busy");
    this.removeAttribute("data-blocks-ready");
  }

  /* ------------------------------------------------------------- submitting */

  private onSubmit(event: SubmitEvent): void {
    const attached = this.attached;
    if (attached === null) return;

    /* A second press while the first request is out. Swallow it — and note
       that the button is NOT disabled to achieve this: it keeps its name and
       its tab stop, and the live region has already said "Sending…". */
    if (this.busy) {
      event.preventDefault();
      return;
    }

    const invalid = this.validate(attached);
    if (invalid !== null) {
      event.preventDefault();
      /* The form-level fact goes to the live region; the field-level fact is
         about to be read by the focus move, from the description the field
         now points at. Two different sentences, one per channel.

         `repeat`, because pressing submit again without fixing anything
         produces the identical sentence, the identical field message, and a
         focus move to the element that already holds focus — so without it
         the second press is answered by nothing at all. */
      this.setStatus("error", this.text.invalidSummary, { repeat: true });
      invalid.focus();
      return;
    }

    /*
      NAVIGATE MODE — and every fallback into it. The served form does what
      it always did: the browser POSTs and renders whatever comes back. This
      is the contract for `variant="unlock"` (the gated content can only
      come from the server), the answer for markup with no usable action,
      and the answer for any method other than POST.
    */
    const endpoint = this.asyncEndpoint(attached.form);
    if (endpoint === null) return;

    event.preventDefault();
    void this.send(attached, endpoint);
  }

  /**
   * The absolute URL an async submit would post to, or null when the async
   * path is not legal for this instance and this form — in which case the
   * browser performs the served navigation instead.
   *
   * Everything here is read from ATTRIBUTES. `form.action` falls back to the
   * document URL when the attribute is absent (posting the page to itself),
   * and both `form.action` and `form.method` are shadowed outright by a
   * control of that name (see the header) — so neither property is touched
   * anywhere in this file. Resolving the URL here rather than at fetch time
   * also means an action the URL parser cannot make sense of falls back to
   * the navigation instead of throwing inside the request.
   */
  private asyncEndpoint(form: HTMLFormElement): string | null {
    if (this.getAttribute("submit-mode") !== "async") return null;
    if (typeof fetch !== "function") return null;

    const action = form.getAttribute("action");
    if (action === null || action.trim() === "") return null;

    /* A GET form's fields belong in the URL, which is where an email address
       must never go. The build guard refuses `method="get"` outright; this
       is the hand-written path's answer. An absent attribute means GET. */
    const method = (form.getAttribute("method") ?? "get").trim().toLowerCase();
    if (method !== "post") return null;

    /* Against the form's own base URL, so a document `<base>` is honoured
       exactly as the browser would honour it for the navigation this
       replaces. */
    try {
      return new URL(action.trim(), form.baseURI).href;
    } catch {
      return null;
    }
  }

  private async send(attached: Attached, endpoint: string): Promise<void> {
    const { form } = attached;
    this.setBusy(true);
    this.setStatus("busy", this.text.submitting);

    const flight = new AbortController();
    attached.flight = flight;

    try {
      const result = await this.dispatch(form, endpoint, flight.signal);
      /* Disconnected mid-flight: the element this would report into is no
         longer in the document. */
      if (this.attached === null) return;
      const message = result.message ?? (result.ok ? this.text.success : this.text.failure);
      this.setStatus(result.ok ? "success" : "error", message);
      if (result.ok) resetForm(form);
    } catch (error) {
      if (this.attached === null) return;
      if (flight.signal.aborted) return;

      /*
        THE DEGRADATION, and the reason this component does not report a
        network failure the reader cannot act on. A TypeError out of fetch is
        the network-level failure signature, and it is ALSO what a
        cross-origin endpoint with no CORS headers looks like from script —
        a request the browser would have completed perfectly well as a form
        navigation. So hand the job back to the served form, which is what
        the un-enhanced document would have done anyway.

        `submit()` and not `requestSubmit()`: the former does not dispatch a
        submit event, so it cannot re-enter the listener above. Constraint
        validation was already run by hand. It is called through
        HTMLFormElement.prototype (see submitForm) because a control named
        `submit` shadows the method on the instance — and a throw here would
        turn the one path that hands the job back to the browser into a dead
        end.

        Offline is separated first because navigating with no connection
        replaces the article with a browser error page — worse than a
        sentence saying nothing was sent. `navigator.onLine` is read LIVE at
        the moment of the check, never cached.
      */
      const networkLevel = error instanceof TypeError;
      if (networkLevel && typeof navigator !== "undefined" && navigator.onLine === false) {
        this.setStatus("error", this.text.offline);
        return;
      }
      if (networkLevel) {
        console.warn(
          `[${TAG_NAME}] The async submit could not reach ${endpoint} — falling back to a normal form submit. If the endpoint is cross-origin, it needs CORS headers for submit-mode="async"; otherwise use submit="navigate".`,
        );
        this.setStatus(null, "");
        submitForm(form);
        return;
      }
      this.setStatus("error", this.text.failure);
    } finally {
      if (this.attached !== null && this.attached.flight === flight) this.attached.flight = null;
      this.setBusy(false);
    }
  }

  /**
   * Runs the registered handler if there is one, otherwise posts the form to
   * its own action.
   *
   * The fetch is deliberately the same request the browser would have made:
   * the form's action, the form's method, the form's encoding, the form's
   * fields, same-origin credentials (fetch's default), and one extra
   * `Accept` header — which is CORS-safelisted, so it adds no preflight — so
   * an endpoint that can answer in JSON knows it may. Nothing is added to
   * the payload, and no other request is made from anywhere in this file.
   *
   * `endpoint` is passed in already resolved (asyncEndpoint), so no field
   * name can steer this request.
   */
  private async dispatch(
    form: HTMLFormElement,
    endpoint: string,
    signal: AbortSignal,
  ): Promise<SubscribeResult> {
    const data = new FormData(form);

    const handlerName = this.getAttribute("handler");
    if (handlerName !== null && handlerName !== "") {
      const handler = windowRegistry<string, SubscribeHandler>(HANDLER_REGISTRY).get(handlerName);
      if (handler === undefined) {
        console.warn(
          `[${TAG_NAME}] No handler is registered as "${handlerName}"; posting to the form's action instead. Call registerSubscribeHandler("${handlerName}", fn) from @blocks-md/core/behaviors/subscribe before the form can be submitted.`,
        );
      } else {
        const values: Record<string, string> = {};
        for (const [key, value] of data.entries()) {
          if (typeof value === "string") values[key] = value;
        }
        try {
          /* Widened on purpose. The TYPE requires a result (see
             SubscribeHandler), but a JavaScript consumer whose handler falls
             off the end returns undefined, and treating that as a crash
             would punish the most natural way to write "await my client,
             then done". Forgiving runtime, honest types. */
          const result = (await handler({ form, values, signal })) as SubscribeResult | undefined;
          if (result === undefined || result === null) return { ok: true };
          const message = clampMessage(result.message);
          return message === null ? { ok: result.ok } : { ok: result.ok, message };
        } catch (error) {
          if (signal.aborted) throw error;
          /*
            A handler owns its own transport, so its failure is reported as a
            failure rather than falling through to the form's action. Posting
            the form after a handler already partly succeeded is how a reader
            ends up subscribed twice, or subscribed by a request the handler
            had explicitly declined to make. The reader gets the failure
            sentence and a working button; the developer gets this.

            Converted to a result rather than rethrown so it cannot reach the
            network-level TypeError branch in send(), whose fallback —
            submitting the served form — is exactly what the paragraph above
            rules out here.
          */
          console.warn(
            `[${TAG_NAME}] The "${handlerName}" submit handler threw. Reporting a failure to the reader; the form was NOT posted to its action, because a handler that failed part-way may already have done the work.`,
            error,
          );
          return { ok: false };
        }
      }
    }

    const response = await fetch(endpoint, {
      method: "post",
      body: encodeBody(form, data),
      headers: { Accept: "application/json" },
      signal,
    });

    const message = clampMessage(await readMessage(response));
    return message === null ? { ok: response.ok } : { ok: response.ok, message };
  }

  /* ------------------------------------------------------------ validation */

  /**
   * Marks every invalid field and returns the first one, or null when the
   * form is fit to send.
   *
   * The messages come from the FIELD, not from this bundle: each control
   * carries its own `data-blocks-error-*` text, served by the skin from the
   * merged strings. A field with no attribute for the failure it hit falls
   * back to `validity`'s own `validationMessage`, which the browser has
   * already localized — never to English from here.
   */
  private validate(attached: Attached): HTMLElement | null {
    let first: HTMLElement | null = null;

    for (const field of attached.fields) {
      const control = asValidatable(field);
      if (control === null) continue;

      if (control.checkValidity()) {
        this.clearField(field);
        continue;
      }

      const message = this.messageFor(field, control);
      this.markField(field, message);
      if (first === null) first = field;
    }

    return first;
  }

  private messageFor(field: HTMLElement, control: ValidatableControl): string {
    const missing = field.getAttribute("data-blocks-error-missing");
    const invalid = field.getAttribute("data-blocks-error-invalid");
    if (control.validity.valueMissing && missing !== null && missing !== "") return missing;
    if (
      (control.validity.typeMismatch || control.validity.patternMismatch) &&
      invalid !== null &&
      invalid !== ""
    ) {
      return invalid;
    }
    return control.validationMessage;
  }

  private markField(field: HTMLElement, message: string): void {
    field.setAttribute("aria-invalid", "true");
    const box = this.errorBoxFor(field);
    if (box === null) return;
    const text = box.querySelector<HTMLElement>("[data-blocks-subscribe-error-text]") ?? box;
    text.textContent = message;
    box.removeAttribute("hidden");
  }

  private clearField(field: HTMLElement): void {
    field.removeAttribute("aria-invalid");
    const box = this.errorBoxFor(field);
    if (box === null) return;
    const text = box.querySelector<HTMLElement>("[data-blocks-subscribe-error-text]") ?? box;
    text.textContent = "";
    box.setAttribute("hidden", "");
  }

  private clearIfValid(field: HTMLElement): void {
    if (field.getAttribute("aria-invalid") !== "true") return;
    const control = asValidatable(field);
    if (control === null || !control.checkValidity()) return;
    this.clearField(field);
  }

  private errorBoxFor(field: HTMLElement): HTMLElement | null {
    const id = field.getAttribute("data-blocks-error");
    if (id === null || id === "") return null;
    /* getElementById rather than a scoped lookup: the box is referenced by
       `aria-describedby`, which is document-scoped, so the id has to be
       unique in the document anyway and this cannot disagree with what the
       accessibility tree resolved. */
    return document.getElementById(id);
  }

  /* --------------------------------------------------------------- reporting */

  /**
   * The single writer of the live region.
   *
   * `state` drives the stylesheet's shape channel (a rail and one of the two
   * served glyphs); the TEXT is what actually carries the meaning, and it is
   * always written — a state with no sentence would be colour and shape
   * alone, which this component does not ship.
   *
   * `repeat` is the answer to a live region's one structural failure: a
   * region announces CHANGES, so writing the same sentence into it a second
   * time is silence. Idempotent re-renders should be silent — that is what
   * the dedupe below is for — but a press must never be. Pressing submit
   * twice on an empty field ran validate(), wrote the identical message into
   * the identical field, hit the dedupe, and moved focus to the element that
   * already had it: nothing changed anywhere in the document and nothing was
   * spoken, which is the "silence after a press is indistinguishable from a
   * broken button" failure this component's own build guard names. With
   * `repeat` the region is emptied and the sentence rewritten in a later
   * task, so the change is two mutations rather than none.
   */
  private setStatus(
    state: StatusState | null,
    message: string,
    options: { repeat?: boolean } = {},
  ): void {
    /* Any write supersedes a pending re-announcement, including this one. */
    this.cancelRestate();

    const attached = this.attached;
    if (attached === null || attached.status === null) return;

    const target = attached.statusText ?? attached.status;
    if (
      target.textContent === message &&
      attached.status.getAttribute("data-blocks-state") === state
    ) {
      if (options.repeat === true && message !== "") this.restate(message);
      return;
    }

    if (state === null) {
      attached.status.removeAttribute("data-blocks-state");
    } else {
      attached.status.setAttribute("data-blocks-state", state);
    }
    target.textContent = message;
  }

  /**
   * Says an unchanged sentence again.
   *
   * Emptied now, rewritten in a LATER TASK rather than later in this one:
   * two mutations inside one task are delivered to the accessibility tree as
   * one batch, and a batch whose net effect is no change is not an
   * announcement. The empty write is itself inaudible — a live region that
   * loses its text says nothing — so the reader hears the sentence once,
   * which is what they asked for by pressing the button again.
   *
   * The timer is owned (cancelled on any later write and on disconnect), and
   * the callback re-reads `this.attached` because an element removed in the
   * meantime has no region to write into.
   */
  private restate(message: string): void {
    const region = this.attached?.status;
    if (region === null || region === undefined) return;
    const target = this.attached?.statusText ?? region;
    target.textContent = "";

    this.restateTimer = setTimeout(() => {
      this.restateTimer = null;
      const live = this.attached;
      if (live === null || live.status === null) return;
      (live.statusText ?? live.status).textContent = message;
    }, 0);
  }

  private cancelRestate(): void {
    if (this.restateTimer === null) return;
    clearTimeout(this.restateTimer);
    this.restateTimer = null;
  }

  /**
   * The in-flight mark.
   *
   * `aria-disabled`, never `disabled` (DECISIONS entry 14, the kit-wide
   * rule): a disabled control drops out of the tab order, and if the reader
   * pressed it with the keyboard, focus goes with it — to <body>, exactly as
   * the live region starts speaking. The repeat-submit guard is the `busy`
   * flag in onSubmit, not the DOM.
   */
  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.toggleAttribute("data-blocks-busy", busy);
    const control = this.attached?.submitControl;
    if (control === undefined || control === null) return;
    if (busy) {
      control.setAttribute("aria-disabled", "true");
    } else {
      control.removeAttribute("aria-disabled");
    }
  }

  private resolveText(): void {
    const variant = this.getAttribute("variant");
    const variantLayer =
      variant !== null && variant in subscribeVariantStrings
        ? subscribeVariantStrings[variant as SubscribeVariant]
        : null;
    /* mergeSubscribeStrings, not a spread: an explicit undefined must never
       clobber a default (see the helper). */
    this.text = mergeSubscribeStrings(variantLayer, this.attrStrings, this.stringsOverride);
  }
}

/* ==========================================================================
   FREE FUNCTIONS
   ========================================================================== */

type ValidatableControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** Narrows a marked field to something with a `validity`, or null. */
function asValidatable(field: HTMLElement): ValidatableControl | null {
  if (
    field instanceof HTMLInputElement ||
    field instanceof HTMLSelectElement ||
    field instanceof HTMLTextAreaElement
  ) {
    return field;
  }
  return null;
}

/**
 * The request body, in the encoding the form itself declares.
 *
 * A form defaults to `application/x-www-form-urlencoded`, and passing a
 * FormData to fetch would silently send `multipart/form-data` instead — a
 * different request from the one the un-enhanced document makes, and one a
 * good many subscribe endpoints do not parse. So the enctype decides, and
 * the async path stays byte-comparable with the navigation it replaces.
 *
 * From the attribute, like every other form value this file reads: a control
 * named `enctype` shadows the IDL property (see the header).
 */
function encodeBody(form: HTMLFormElement, data: FormData): FormData | URLSearchParams {
  const enctype = (form.getAttribute("enctype") ?? "").trim().toLowerCase();
  if (enctype === "multipart/form-data") return data;
  const params = new URLSearchParams();
  for (const [key, value] of data.entries()) {
    /* File entries cannot be urlencoded. This component ships no file input,
       so this only ever skips something a consumer added to the same form,
       and skipping it is better than throwing on their behalf. */
    if (typeof value === "string") params.append(key, value);
  }
  return params;
}

/*
  submit() and reset() through the PROTOTYPE, never off the instance.

  HTMLFormElement is `[LegacyOverrideBuiltIns]`, so a control named `submit`
  or `reset` becomes an own property of the form that shadows the method —
  `form.submit()` then throws "is not a function". Both call sites are ones
  where a throw does real harm rather than merely failing: `submit` is the
  degradation path that hands a network-level failure back to the browser,
  and `reset` runs INSIDE the try block after a submit that already
  succeeded, where a TypeError would be read as a network failure and answer
  it by posting the form a second time — subscribing the reader twice.

  The build guard refuses both names on the component path (guards.ts); this
  is the hand-written path's answer, and it costs one indirection.
*/
function submitForm(form: HTMLFormElement): void {
  HTMLFormElement.prototype.submit.call(form);
}

function resetForm(form: HTMLFormElement): void {
  HTMLFormElement.prototype.reset.call(form);
}

/** The endpoint's own sentence, when it sent one as JSON. */
async function readMessage(response: Response): Promise<string | undefined> {
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("json")) return undefined;
  try {
    const parsed: unknown = await response.json();
    if (parsed === null || typeof parsed !== "object") return undefined;
    const bag = parsed as Record<string, unknown>;
    const candidate = response.ok ? bag.message : (bag.error ?? bag.message);
    return typeof candidate === "string" ? candidate : undefined;
  } catch {
    return undefined;
  }
}

/** Trimmed, capped, and never markup — it goes in through textContent. */
function clampMessage(message: string | undefined): string | null {
  if (message === undefined) return null;
  const trimmed = message.trim();
  if (trimmed === "") return null;
  return trimmed.length > MESSAGE_LIMIT ? trimmed.slice(0, MESSAGE_LIMIT) : trimmed;
}

declare global {
  interface HTMLElementTagNameMap {
    "blocks-subscribe": BlocksSubscribe;
  }
}

/*
  Guarded, because an Astro component's <script> and a page template's
  runtime import can both pull this module into one page — and duplicate
  bundles can each carry a copy — while customElements.define throws on a
  second registration. First registrant wins. Off the DOM there is no
  customElements and nothing to define, which is what makes this module safe
  for the Astro skin to import at build time for the strings helpers.
*/
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  if (!customElements.get(TAG_NAME)) {
    customElements.define(TAG_NAME, BlocksSubscribe);
  }
}

export default BlocksSubscribe;
