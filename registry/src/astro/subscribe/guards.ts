/*
  The rules a subscribe box has to satisfy, in one place, self-contained
  (conventions §8): accessibility invariants — and, in this component, the
  HONESTY invariants that go with asking a reader for their address — are
  build errors with corrective messages, not lint warnings.

  WHAT IS GUARANTEED, and why each one refuses to build rather than warn:

  1. THERE IS A REAL DESTINATION. `action` is required and must be a URL a
     browser can POST to without a script. This is the rule the whole
     component hangs off: a subscribe box whose only submit path is
     JavaScript excludes every reader whose script did not arrive, and the
     kit's served HTML is contracted to work in exactly that state
     (conventions §1). A `handler` is an ENHANCEMENT over the action, never a
     substitute, so a consumer whose provider is a client-side SDK still owes
     an endpoint. `javascript:`, `data:`, `mailto:` and a bare fragment are
     refused: none of them is a place a form can post an address to.

  2. THE ADDRESS NEVER TRAVELS IN A URL. `method` must be POST. A GET form
     puts the reader's email address in the query string, which is to say in
     the browser's history, in the server's access log, in any proxy in
     between, and in the `Referer` header of the next request the resulting
     page makes.

  3. GATING IS HONEST BY CONSTRUCTION, AND THE GUARD KEEPS IT THAT WAY.
     `variant="unlock"` requires the gated content as the default slot, and
     the skin renders that slot ONLY when `unlocked` is true — so the gated
     text is genuinely absent from the served HTML, not present-and-hidden.
     Two refusals protect the shape: the other variants refuse a default slot
     (content that would be silently dropped is a content-loss bug), and
     `variant="unlock"` refuses `submit="async"`, because unlocked content
     can only come from the server on a later render — an async submit would
     leave the reader on a page that still correctly lacks it, with a reload
     as the only way forward and the announcement destroyed by that reload.

  4. AN OFFER SAYS WHAT IT IS. `variant="download"` requires `meta` — what
     the reader gets in exchange for their address, in words: format, size,
     length. Asking for an email for a file you will not describe is the
     dishonest half of this pattern, and it is the half a component library
     is uniquely able to refuse.

  5. A PROP THAT WOULD BE SILENTLY IGNORED IS AN ERROR — a `handler` with
     `submit="navigate"` (it would never run), an unknown `variant`,
     `consent`, or `submit` mode, an empty `id`.

  6. NO FIELD NAME MAY CLOBBER THE FORM ITSELF. HTMLFormElement is
     `[LegacyOverrideBuiltIns]` in the HTML spec: a control's `name` becomes
     an own property of the form element that SHADOWS the member of the same
     name. `<input name="action">` makes `form.action` return that input
     rather than the URL — which is not a hypothetical, because `action` is
     the field name WordPress's admin-ajax.php requires — and
     `<input name="submit">` makes `form.submit()` throw. The behaviour is
     hardened against all of it (attributes and prototype calls only, see its
     header), so this refusal is not what keeps the component working; it is
     what stops a consumer shipping a form whose own scripts, and every
     script after them, read an element where they asked for a string.

  7. NO STRING THE READER DEPENDS ON MAY BE EMPTIED. The label, the submit
     text, the field messages, and — in async mode — every live-region
     sentence. A translator may reword any of them; nobody may empty one.

  WHAT IS UNREPRESENTABLE RATHER THAN GUARDED: the honeypot. The classic
  anti-spam honeypot is a text input hidden with CSS and a label nobody is
  meant to read; screen readers reach it, focus it, and read the label, and
  password managers autofill it — so the readers it catches are
  disproportionately the ones using assistive technology, and the site owner
  never finds out because the rejection happens server-side. This component
  exposes no arbitrary-field API at all: the only visible controls are the
  email field and the optional consent checkbox, and `hiddenFields` emits
  `<input type="hidden">` ONLY. A type=hidden input is not focusable, is not
  in the accessibility tree, and is not autofilled — it is the platform's own
  hidden field, and it is the right channel for the server-issued token or
  list id an endpoint needs. On the hand-written markup path there is no
  component to constrain the author, so assertSubscribeMarkup below refuses
  the honeypot shape explicitly.

  Class membership is exact token equality against the split class list,
  never a substring or word-boundary match, so a consumer's own
  `blocks-subscribe-note` is somebody else's class rather than a miscounted
  part (DECISIONS entry 13's rule, learned in outcome's guard).
*/

import type { SubscribeStrings, SubscribeVariant } from "@blocks-md/core/behaviors/subscribe";

export type { SubscribeStrings, SubscribeVariant };

/** How the enhanced submit behaves. See rule 3 for why unlock is fixed. */
export type SubscribeSubmitMode = "async" | "navigate";

/** Whether a consent checkbox is rendered, and whether it blocks the submit. */
export type SubscribeConsent = "off" | "optional" | "required";

/** One `<input type="hidden">` the consumer's endpoint needs. */
export interface SubscribeHiddenField {
  /** The field name the endpoint reads. */
  name: string;
  /** Its value. Server-issued tokens, list ids, tags. */
  value: string;
}

/**
 * The submit mode a variant runs in when the author does not say.
 *
 * `unlock` is navigate by contract (rule 3). `download` is navigate because
 * the honest way to deliver a file is to let the endpoint answer the POST
 * with it — a `Content-Disposition` response or a redirect — which needs no
 * client-side URL construction and behaves identically with and without
 * JavaScript. `newsletter` is the one case where staying on the page is the
 * whole point.
 */
export function defaultSubmitMode(variant: SubscribeVariant): SubscribeSubmitMode {
  return variant === "newsletter" ? "async" : "navigate";
}

const COMPONENT = "Subscribe";

/** Frames a build failure so it names the component and the offending prop. */
function fail(subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. */
  throw new Error([`<${COMPONENT}> (${subject}):`, ...lines].join(" "));
}

const VARIANTS: SubscribeVariant[] = ["newsletter", "unlock", "download"];
const SUBMIT_MODES: SubscribeSubmitMode[] = ["async", "navigate"];
const CONSENT_MODES: SubscribeConsent[] = ["off", "optional", "required"];

/*
  Control names that would shadow the form element itself (rule 6).

  Two halves, both real. The first is HTMLFormElement's own IDL vocabulary —
  the properties and methods that describe or operate the form, which is what
  a script reaching for `form.action` or `form.submit()` expects to find. The
  second is the small set of inherited members THIS component's runtime calls
  on the form node; shadowing one of those stops the enhancement attaching at
  all, silently, on a page whose served form still works.

  Matched exactly, never case-insensitively, because the shadowing is exact:
  the named property is the control's `name` verbatim, so `novalidate` is
  harmless and `noValidate` is not.
*/
const RESERVED_FIELD_NAMES = new Set([
  /* HTMLFormElement */
  "acceptCharset",
  "action",
  "autocomplete",
  "checkValidity",
  "elements",
  "encoding",
  "enctype",
  "length",
  "method",
  "name",
  "noValidate",
  "rel",
  "relList",
  "reportValidity",
  "requestSubmit",
  "reset",
  "submit",
  "target",
  /* What the runtime calls on the form node */
  "addEventListener",
  "baseURI",
  "getAttribute",
  "hasAttribute",
  "removeAttribute",
  "removeEventListener",
  "setAttribute",
]);

/**
 * The refusal for a control name that would shadow a form member.
 *
 * `subject` is the prop being validated, so the message names the thing the
 * author wrote rather than a field index they have to count to.
 */
function failReservedName(subject: string, name: string): never {
  fail(subject, [
    `a control in this form is named "${name}", which is the name of a member of the form element itself.`,
    `The HTML spec makes a form's controls override its own properties (HTMLFormElement is [LegacyOverrideBuiltIns]), so this control would make form.${name} return the <input> instead of what every script reading it expects — form.action stops being the URL, form.submit stops being callable, form.getAttribute stops being a function.`,
    "Rename the field.",
    'If the endpoint requires this exact name — WordPress\'s admin-ajax.php requires "action" — put it in the action URL instead: action="/wp-admin/admin-ajax.php?action=my_handler". It is read from the query string on a POST just the same, and no reader data goes in the URL.',
  ]);
}

/** Schemes that are not endpoints. */
const REFUSED_SCHEMES: { scheme: string; why: string[] }[] = [
  {
    scheme: "javascript:",
    why: [
      "A javascript: action does nothing at all in a document served without scripts, which is the state this kit's served HTML is contracted to work in (conventions §1).",
      "Point action at the endpoint that receives the address, and register a submit callback with registerSubscribeHandler() if you also want a client-side path.",
    ],
  },
  {
    scheme: "data:",
    why: ["A data: URL is not somewhere a form can post an address to."],
  },
  {
    scheme: "mailto:",
    why: [
      "A mailto: action opens the reader's mail client with the form fields in a draft — it does not subscribe anyone, it exposes the address to whatever handler the OS picks, and on a device with no mail client configured it does nothing visible at all.",
      "Point action at an HTTP endpoint.",
    ],
  },
  {
    scheme: "tel:",
    why: ["A tel: action is not somewhere a form can post an address to."],
  },
];

/**
 * Normalises a URL the way the URL parser normalises before reading a
 * scheme.
 *
 * Per the URL Standard's basic parser — and HTML's step for turning an
 * attribute into a URL — ASCII tab, newline, and carriage return are REMOVED
 * from the input before the scheme is read, and leading C0/space is
 * stripped. So `java&#9;script:…` reaches the browser as a working
 * `javascript:` URL while `startsWith("javascript:")` on the trimmed string
 * sees nothing at all. Built by code point rather than by a character class
 * of literal control characters, which is unreadable and lints as a mistake.
 * (Lifted verbatim from link-list's guard, deliberately: two URL-probing
 * implementations in one kit drift.)
 */
function schemeProbe(url: string): string {
  return Array.from(url.toLowerCase())
    .filter((character) => character.charCodeAt(0) > 0x20)
    .join("");
}

/** Everything the component knows about itself when it validates. */
export interface SubscribeGuardInput {
  variant: unknown;
  heading: unknown;
  headingLevel: unknown;
  action: unknown;
  method: unknown;
  submitMode: unknown;
  handler: unknown;
  consent: unknown;
  emailName: unknown;
  consentName: unknown;
  hiddenFields: unknown;
  meta: unknown;
  unlocked: unknown;
  id: unknown;
  /** Whether a default slot was passed (`Astro.slots.has("default")`). */
  hasContent: boolean;
  /** The merged strings, after variant defaults and author overrides. */
  strings: SubscribeStrings;
}

/**
 * Validates the props, the shapes they depend on, and nothing else.
 *
 * Runs in the component's frontmatter, so it throws at the file that set the
 * props (conventions §8).
 */
export function assertSubscribe(input: SubscribeGuardInput): void {
  /* ---------------------------------------------------------------- shape */

  if (typeof input.variant !== "string" || !VARIANTS.includes(input.variant as SubscribeVariant)) {
    fail("variant", [
      `variant is "${String(input.variant)}"; it must be one of ${VARIANTS.map((v) => `"${v}"`).join(", ")}.`,
      "newsletter is a plain subscribe box; unlock gates content the server renders; download trades an address for a file.",
    ]);
  }
  const variant = input.variant as SubscribeVariant;

  const heading = typeof input.heading === "string" ? input.heading.trim() : "";
  if (!heading) {
    fail("heading", [
      "heading is required and cannot be empty.",
      "It is the heading that names this block, and with a gated variant it is the only thing telling a reader what is behind the gate.",
      'Write what the reader gets — "Get the field guide", "Keep reading with a free subscription" — not "Subscribe".',
    ]);
  }

  if (
    typeof input.headingLevel !== "number" ||
    !Number.isInteger(input.headingLevel) ||
    input.headingLevel < 2 ||
    input.headingLevel > 6
  ) {
    fail("headingLevel", [
      `headingLevel is ${String(input.headingLevel)}; it must be an integer from 2 to 6.`,
      "A card must not dictate the page outline: set the level that matches the section this block actually sits in.",
      "Level 1 is refused outright — the page has one h1 and it is not a subscribe box.",
    ]);
  }

  if (typeof input.unlocked !== "boolean") {
    fail("unlocked", [
      `unlocked is ${String(input.unlocked)}; it must be true or false.`,
      "It is the SERVER's answer to 'has this reader already subscribed?', and it decides whether the gated content is rendered into the HTML at all.",
      "Compute it from your session/cookie in the page's frontmatter and pass the boolean.",
    ]);
  }

  if (input.id !== undefined && (typeof input.id !== "string" || input.id.trim() === "")) {
    fail("id", [
      "id must be a non-empty string when it is set at all.",
      'It seeds the ids that wire the label, the hint, and the error message to the field; an empty one would produce ids like "-email" and break every one of those references.',
      "Omit it to get a generated one.",
    ]);
  }

  /* --------------------------------------------------------------- action */

  const action = typeof input.action === "string" ? input.action.trim() : "";
  if (!action) {
    fail("action", [
      "action is required and cannot be empty.",
      "It is where the form POSTs, and it is the whole reason this component works with JavaScript disabled: with no action the browser posts the page to itself and the address goes nowhere.",
      "Point it at your own endpoint, your provider's form endpoint, or a serverless function — the kit never ships one and never talks to a provider on your behalf.",
      "If your provider is a client-side SDK, you still owe an endpoint: register the SDK call with registerSubscribeHandler() as an enhancement ON TOP of a working action.",
    ]);
  }

  const probe = schemeProbe(action);
  const refused = REFUSED_SCHEMES.find((entry) => probe.startsWith(entry.scheme));
  if (refused) {
    fail("action", [
      probe === action.toLowerCase()
        ? `action starts with ${refused.scheme}`
        : `action is "${action}", which the browser's URL parser reads as a ${refused.scheme} URL: tab, newline, and carriage return are removed from a URL before its scheme is read, so whitespace inside one hides nothing.`,
      ...refused.why,
    ]);
  }

  if (probe.startsWith("#")) {
    fail("action", [
      `action is "${action}", which posts the form to the current page.`,
      "A fragment is not an endpoint: with no script the browser reloads the article and the address is discarded silently.",
    ]);
  }

  /* An absolute URL must be one a form can post to. A relative action
     ("/api/subscribe", "subscribe.php") has no scheme to check and is left
     alone — it resolves against the consumer's own origin by definition. */
  if (/^[a-z][a-z0-9+.-]*:/i.test(probe)) {
    let parsed: URL | null = null;
    try {
      parsed = new URL(action);
    } catch {
      parsed = null;
    }
    if (parsed === null) {
      fail("action", [
        `action is "${action}", which is not a URL the browser can parse.`,
        "Write an absolute https:// URL, or a path relative to your own site.",
      ]);
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      fail("action", [
        `action uses the ${parsed.protocol} scheme; a form can only post over http or https.`,
      ]);
    }
  }

  const method = typeof input.method === "string" ? input.method.trim().toLowerCase() : "";
  if (method !== "post") {
    fail("method", [
      `method is "${String(input.method)}"; it must be "post".`,
      "A GET form puts the reader's email address in the query string — which is to say in their browser history, in your access logs, in every proxy in between, and in the Referer header of the next request the resulting page makes.",
      "There is deliberately no way to opt out of this.",
    ]);
  }

  /* ---------------------------------------------------------- submit mode */

  if (
    typeof input.submitMode !== "string" ||
    !SUBMIT_MODES.includes(input.submitMode as SubscribeSubmitMode)
  ) {
    fail("submit", [
      `submit is "${String(input.submitMode)}"; it must be "async" or "navigate".`,
      '"async" upgrades the submit to a background POST with an inline status; "navigate" lets the browser do exactly what it does with no JavaScript at all, and only adds the inline validation messages.',
    ]);
  }
  const submitMode = input.submitMode as SubscribeSubmitMode;

  if (variant === "unlock" && submitMode === "async") {
    fail("submit", [
      'variant="unlock" cannot use submit="async".',
      "Gated content is absent from this page's DOM because the server did not render it, and the only thing that can produce a page containing it is the server, on the next request.",
      "An async submit would succeed and leave the reader on a document that still — correctly — has nothing to read, with a reload as the only way forward, and that reload would destroy the very announcement telling them it worked.",
      'Leave submit unset (unlock defaults to "navigate"): the browser posts, your endpoint sets its session cookie and redirects back, and the article renders with unlocked={true}.',
    ]);
  }

  if (input.handler !== undefined) {
    if (typeof input.handler !== "string" || input.handler.trim() === "") {
      fail("handler", [
        "handler must be the non-empty name a submit callback was registered under.",
        'Register it first: registerSubscribeHandler("newsletter", async ({ values }) => { … }) from @blocks-md/core/behaviors/subscribe.',
      ]);
    }
    if (submitMode === "navigate") {
      fail("handler", [
        `handler is "${input.handler}" while submit is "navigate", so it would never run.`,
        'A callback only replaces the request the async path makes; the navigate path is the browser posting the form, and nothing in this kit can intercept that. Either set submit="async" or drop the handler.',
        variant === "unlock"
          ? 'variant="unlock" is fixed to "navigate" (see the submit message), so a handler cannot apply to it at all.'
          : "",
      ]);
    }
  }

  /* -------------------------------------------------------- the two gates */

  if (variant === "unlock" && !input.hasContent) {
    fail("variant=unlock", [
      "an unlock block was given no gated content.",
      "Pass the withheld content as this component's children; it is rendered only when unlocked is true, which is what keeps the gate honest — with unlocked={false} the text is genuinely not in the HTML.",
      '<Subscribe variant="unlock" unlocked={reader.subscribed} …>…the rest of the article…</Subscribe>',
    ]);
  }

  if (variant !== "unlock" && input.unlocked === true) {
    fail("unlocked", [
      `unlocked is true on a ${variant} block, where it does nothing.`,
      'Only variant="unlock" has a gate for it to open; on the others the prop is read and ignored, which is a silent surprise rather than a behaviour.',
      'Set variant="unlock" if this block gates content.',
    ]);
  }

  if (variant !== "unlock" && input.hasContent) {
    fail(`variant=${variant}`, [
      `a ${variant} block was given children, and it renders none.`,
      'Only variant="unlock" has a gated slot; content passed to the others is silently dropped, which is a content-loss bug rather than a styling quirk.',
      'Use variant="unlock" if the children are meant to be gated, or move them outside the component.',
    ]);
  }

  if (variant === "download") {
    const meta = typeof input.meta === "string" ? input.meta.trim() : "";
    if (!meta) {
      fail("meta", [
        'variant="download" requires meta.',
        'meta is what the reader is being asked to trade their address for, in words: format, size, length — "PDF, 2.4 MB, 18 pages".',
        "A download offer that will not say what it is asking for an address in exchange for is the dishonest half of this pattern, and this kit refuses to build one.",
      ]);
    }
  }

  /* --------------------------------------------------------------- fields */

  const emailName = typeof input.emailName === "string" ? input.emailName.trim() : "";
  if (!emailName) {
    fail("emailName", [
      "emailName is required and cannot be empty.",
      "It is the field name your endpoint reads the address from; an unnamed control is not submitted at all.",
      'Most providers expect "email" (the default) or "EMAIL".',
    ]);
  }
  if (RESERVED_FIELD_NAMES.has(emailName)) failReservedName("emailName", emailName);

  if (
    typeof input.consent !== "string" ||
    !CONSENT_MODES.includes(input.consent as SubscribeConsent)
  ) {
    fail("consent", [
      `consent is "${String(input.consent)}"; it must be "off", "optional", or "required".`,
      '"optional" renders a ticked-or-not checkbox and submits either way; "required" blocks the submit until it is ticked.',
    ]);
  }
  const consent = input.consent as SubscribeConsent;

  const consentName = typeof input.consentName === "string" ? input.consentName.trim() : "";
  if (consent !== "off") {
    if (!consentName) {
      fail("consentName", [
        "consentName cannot be empty while a consent checkbox is rendered.",
        "An unnamed checkbox is not submitted, so your endpoint would never learn whether consent was given — which is the only reason to ask.",
      ]);
    }
    if (consentName === emailName) {
      fail("consentName", [
        `consentName and emailName are both "${consentName}".`,
        "Two controls sharing one name post two values under it, and most endpoints read the first and discard the rest.",
      ]);
    }
    if (RESERVED_FIELD_NAMES.has(consentName)) failReservedName("consentName", consentName);
    if (input.strings.consent.trim() === "") {
      fail("strings.consent", [
        "a consent checkbox is rendered and its label string is empty.",
        "A checkbox with no label is a control a reader is asked to tick without being told what they are agreeing to — and screen readers announce it as an unnamed checkbox.",
        'Set strings={{ consent: "Yes, email me new posts. Unsubscribe any time." }}.',
      ]);
    }
  }

  /* -------------------------------------------------------- hidden fields */

  if (input.hiddenFields !== undefined) {
    if (!Array.isArray(input.hiddenFields)) {
      fail("hiddenFields", [
        "hiddenFields must be an array of { name, value } pairs.",
        'They render as <input type="hidden">, which is the platform\'s own hidden field: not focusable, not in the accessibility tree, not autofilled. It is the right channel for a list id or a server-issued token.',
      ]);
    }

    const seen = new Set<string>();
    for (const [index, entry] of (input.hiddenFields as unknown[]).entries()) {
      const subject = `hiddenFields[${index}]`;
      if (entry === null || typeof entry !== "object") {
        fail(subject, ["each hidden field must be an object of the shape { name, value }."]);
      }
      const field = entry as Record<string, unknown>;
      const name = typeof field.name === "string" ? field.name.trim() : "";
      if (!name) {
        fail(subject, [
          "name is required and cannot be empty.",
          "An unnamed input is not submitted, so the field would exist in the HTML and reach the endpoint as nothing.",
        ]);
      }
      if (typeof field.value !== "string") {
        fail(subject, [
          `value for "${name}" is ${typeof field.value}; it must be a string.`,
          "Everything a form posts is text; stringify it yourself so you decide the format your endpoint parses.",
        ]);
      }
      if (name === emailName || (consent !== "off" && name === consentName)) {
        fail(subject, [
          `a hidden field is named "${name}", which is already the name of a visible control in this form.`,
          "Two controls sharing a name post two values under it, and the hidden one would usually win — silently overwriting what the reader typed.",
        ]);
      }
      if (RESERVED_FIELD_NAMES.has(name)) failReservedName(subject, name);
      if (seen.has(name)) {
        fail(subject, [`two hidden fields are both named "${name}".`]);
      }
      seen.add(name);
    }
  }

  /* -------------------------------------------------------------- strings */

  const required: [keyof SubscribeStrings, string[]][] = [
    [
      "emailLabel",
      [
        "The email field's <label>. There is no placeholder-as-label anywhere in this component — a placeholder disappears the moment the reader types, is not a name to assistive technology in every engine, and fails at the exact moment someone is checking what they entered.",
      ],
    ],
    [
      "submit",
      [
        "The submit button's text. A button with no text has no accessible name and nothing to press.",
      ],
    ],
    [
      "errorEmailMissing",
      [
        "The message shown when the address is left blank. Emptying it drops the reader back to the browser's own message, which is not in your site's language and is not associated with the field.",
      ],
    ],
    [
      "errorEmailInvalid",
      ["The message shown when what was typed is not an email address. See errorEmailMissing."],
    ],
  ];

  if (consent === "required") {
    required.push([
      "errorConsentMissing",
      ["The message shown when the required consent box is not ticked."],
    ]);
  }

  if (submitMode === "async") {
    required.push(
      ["submitting", ["What the live region says while the request is out."]],
      ["success", ["What the live region says when it worked. Success must be sayable."]],
      [
        "failure",
        [
          "What the live region says when the endpoint refused. Failure must be sayable — silence after a press is indistinguishable from a broken button.",
        ],
      ],
      ["offline", ["What the live region says when the browser reports no connection."]],
      [
        "invalidSummary",
        [
          "The form-level line the live region carries when a field is invalid. It is a different sentence from the field's own message, which focus is about to read.",
        ],
      ],
    );
  }

  for (const [key, why] of required) {
    if (input.strings[key].trim() === "") {
      fail(`strings.${key}`, [
        `strings.${key} is empty.`,
        ...why,
        "Translate it — that is what the strings surface is for — but do not empty it.",
      ]);
    }
  }
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For pipelines where authors hand-write the subscribe markup because no
   component is available to them. Call assertSubscribeMarkup(entry.body,
   file) from the page template or content loader; it throws with a
   corrective message on the first violation and is a no-op on a body with
   no subscribe box, so it is safe to run over everything.

   Counted and attribute-read rather than parsed — this guard does not parse
   HTML. The cost is stated plainly in each message: it can tell you a body
   has two email inputs and one label, and it cannot tell you which of the
   two is bare. The message names the file, which is enough to find it in a
   file the person reading the error is already editing.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a documented subscribe snippet — this
 * very markup, quoted in a post about the kit — does not trip the rules on
 * its own examples.
 *
 * Line by line rather than one regex, because a regex for nested and
 * unbalanced fences is unreadable and this is the kind of thing that has to
 * be obviously correct. Content is replaced with blank lines rather than
 * deleted so reported line numbers still point at the real line.
 */
function stripCode(body: string): string {
  const lines = body.split("\n");
  let fence: string | null = null;

  const out = lines.map((line) => {
    const opener = /^\s*(`{3,}|~{3,})/.exec(line);

    if (fence !== null) {
      if (opener && line.trim().startsWith(fence)) fence = null;
      return "";
    }

    if (opener) {
      /* The group always exists when the regex matches; index access widens
         to `| undefined` under noUncheckedIndexedAccess, so restate it. */
      fence = opener[1] ?? opener[0];
      return "";
    }

    return line.replace(/`[^`\n]*`/g, "");
  });

  return out.join("\n");
}

/** 1-based line of a match index, for the error message. */
function lineOf(body: string, index: number): number {
  return body.slice(0, index).split("\n").length;
}

/** One tag, split into what the checks below ask about. */
interface Tag {
  /** Character index of the `<`, for line numbers in messages. */
  index: number;
  /** Tag name, lowercased. */
  tag: string;
  /** Everything between the tag name and the closing `>`. */
  attrs: string;
  /** The class attribute split into its tokens (empty when there is none). */
  classes: string[];
}

/**
 * Every tag in the source, from one scan.
 *
 * The class attribute must follow whitespace (`\s`), so a `data-class="…"`
 * cannot be misread as a class attribute by matching on its tail. matchAll
 * rather than an exec loop: spec-guaranteed advance past each match and no
 * assignment-in-condition (DECISIONS entry 8).
 */
function allTags(source: string): Tag[] {
  return Array.from(source.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*)>/g), (hit) => {
    const attrs = hit[2] ?? "";
    const classAttr = /\sclass\s*=\s*"([^"]*)"/i.exec(attrs)?.[1] ?? "";
    return {
      index: hit.index,
      tag: (hit[1] ?? "").toLowerCase(),
      attrs,
      classes: classAttr.split(/\s+/).filter(Boolean),
    };
  });
}

const ROOT = "blocks-subscribe";
const FORM = "blocks-subscribe__form";

function attr(attrs: string, name: string): string | null {
  const hit = new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`, "i").exec(attrs);
  return hit?.[1] ?? null;
}

function hasAttr(attrs: string, name: string): boolean {
  return new RegExp(`\\s${name}(\\s|=|$)`, "i").test(attrs);
}

/** The half-open source range one element occupies. */
interface Range {
  start: number;
  end: number;
}

/**
 * The source range of each subscribe `<form>`.
 *
 * HTML forbids nested forms, so the first `</form>` after an opening tag is
 * that form's own closing tag — which makes this window exact rather than a
 * guess, unlike anything that would have to match `</div>`. An unclosed form
 * (which is its own bug, and one this scan cannot report) runs to the end of
 * the body.
 *
 * This is what keeps every message in this file pointed at markup that
 * belongs to a subscribe box. The header's coarseness disclaimer covers "it
 * cannot tell which of two boxes is the bare one"; it has never covered
 * blaming a subscribe box for an unrelated element elsewhere in the article.
 */
function formRanges(source: string, forms: Tag[]): Range[] {
  const lower = source.toLowerCase();
  return forms.map((hit) => {
    const close = lower.indexOf("</form", hit.index);
    return { start: hit.index, end: close === -1 ? source.length : close };
  });
}

function within(ranges: Range[], index: number): boolean {
  return ranges.some((range) => index >= range.start && index < range.end);
}

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * In `md`, seven checks, in the order a reader meets the failure:
 *
 * 1. THE HONEYPOT IS REFUSED OUTRIGHT — any focusable input hidden with a
 *    class or an inline style. This is the one rule the component path gets
 *    for free (it exposes no arbitrary-field API) and the hand-written path
 *    has to be told, and it is the most important check in this file: a
 *    honeypot rejects disproportionately the readers using assistive
 *    technology and the site owner never finds out.
 * 2. There is a marked `<form data-blocks-subscribe-form>` with an `action`.
 * 3. Its method is POST.
 * 4. The email control is `type="email"` with `autocomplete` and a `name`.
 * 5. It has a real `<label for>` pointing at its id — not a placeholder.
 * 6. The live region is served (`role="status"` +
 *    `data-blocks-subscribe-status`).
 * 7. Nothing is `disabled` in the served markup (a disabled submit is not an
 *    error channel, and a disabled control served to a no-JS reader is a
 *    control they can never use).
 *
 * Every check is scoped to the subscribe box: checks 3–5 and 7 look only
 * inside a marked subscribe form, and 1 and 6 only after the first subscribe
 * root. An unrelated form, email field, live region, or disabled button
 * elsewhere in the article is somebody else's markup, and must neither be
 * blamed for a failure nor stand in for a missing part.
 *
 * In `mdx`, hand-written subscribe markup is refused outright, because the
 * checks above are the weaker half of the contract: only the component runs
 * the action-scheme, gating, and strings rules, and an MDX file has the
 * component available.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty
 *               is a no-op, so this can run over a whole collection.
 * @param file   What to call the file in the error, e.g.
 *               `src/content/posts/${id}.md` — the message must name the
 *               file to open (conventions §8).
 * @param format Which rule set applies: `md` checks the hand-written HTML
 *               form; `mdx` refuses it and points at <Subscribe> instead.
 */
export function assertSubscribeMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const tags = allTags(source);

  const roots = tags.filter(
    (hit) => hit.classes.includes(ROOT) || hasAttr(hit.attrs, "data-blocks-subscribe-form"),
  );
  if (roots.length === 0) return;

  if (format === "mdx") {
    const first = roots[0];
    throw new Error(
      [
        `A subscribe box is written as raw markup in a component file (${file} line ${lineOf(source, first?.index ?? 0)}).`,
        "MDX passes literal HTML straight through as JSX, so nothing checks that the action is a real endpoint, that the method is POST, that a gated variant is not hiding its content with CSS, or that no live-region string has been emptied — those refusals only run inside the component.",
        'Use <Subscribe variant="newsletter" heading="…" action="…" /> instead.',
        "The raw HTML form is for plain `.md` content, which has no components available.",
        "See docs/components/subscribe.md.",
      ].join(" "),
    );
  }

  /* 1. THE HONEYPOT. Any input that is not type=hidden and is nonetheless
        hidden from the eye: the visually-hidden utility class, or an inline
        style doing the classic off-screen trick. A type=hidden input is
        exempt because it is not focusable, not in the accessibility tree,
        and not autofilled — the platform's own hidden field, and the right
        channel for a token. */
  /* Scoped to what follows the first subscribe root, so an unrelated hidden
     input elsewhere in the body is somebody else's markup. Coarse, like every
     check in this file — it is a scan, not a parse (see the header). */
  const firstRoot = roots[0]?.index ?? 0;
  const inputs = tags.filter((hit) => hit.tag === "input" && hit.index >= firstRoot);
  for (const hit of inputs) {
    const type = (attr(hit.attrs, "type") ?? "text").toLowerCase();
    if (type === "hidden") continue;

    const line = lineOf(source, hit.index);
    const fix =
      'If the field carries a server-issued token or a list id, make it a real hidden field: <input type="hidden" name="…" value="…"> — not focusable, not in the accessibility tree, not autofilled, and the channel this component\'s hiddenFields prop emits.';

    /*
      The `hidden` ATTRIBUTE is a different mistake from the CSS one and gets
      its own sentence, because saying "hidden but focusable" about it would
      be false: `hidden` is display:none, so the field is genuinely
      unreachable. It is still wrong — it submits a value the reader can
      neither see nor change, which is what type=hidden is for and says so —
      and it is one CSS rule away from being the real trap, since any author
      `display` declaration on the element defeats the attribute outright.
    */
    if (hasAttr(hit.attrs, "hidden")) {
      throw new Error(
        [
          `A subscribe form has an <input> carrying the hidden ATTRIBUTE (${file} line ${line}).`,
          'That submits a value the reader can neither see nor change, which is exactly what type="hidden" exists for — and unlike type="hidden" it is one author `display` declaration away from becoming a visible, focusable field nobody meant to ship.',
          fix,
        ].join(" "),
      );
    }

    const style = (attr(hit.attrs, "style") ?? "").replace(/\s+/g, "").toLowerCase();
    const hiddenByClass = hit.classes.includes("blocks-visually-hidden");
    const hiddenByStyle =
      /display:none/.test(style) ||
      /visibility:hidden/.test(style) ||
      /(left|right|top|inset-inline-start):-\d/.test(style) ||
      /opacity:0(?!\.)/.test(style);

    if (hiddenByClass || hiddenByStyle) {
      throw new Error(
        [
          `A subscribe form contains an <input> hidden with ${hiddenByClass ? "the visually-hidden utility class" : "an inline style"} (${file} line ${line}).`,
          "That is the honeypot shape, and this kit refuses it: a screen reader reaches the field, focuses it, and reads its label, and a password manager will autofill it — so the submissions a honeypot rejects skew hard toward readers using assistive technology, and you never find out because the rejection happens on your server.",
          fix,
          "If it is anti-spam, do it server-side (rate limits, a signed nonce, double opt-in). See the anti-patterns in docs/components/subscribe.md.",
        ].join(" "),
      );
    }
  }

  /* 2 & 3. A real destination, and the right method.

     Only MARKED forms are looked at, which is what stops an unrelated
     `<form method="get">` in the same article — a site-search demo, a quoted
     snippet outside a code fence — from being reported as this subscribe
     box's mistake. It also makes the miss honest in the other direction: a
     form without `data-blocks-subscribe-form` is a form the runtime will
     never find, so a box that lost the mark has no subscribe form, and that
     is what the message says. */
  const realForms = tags.filter(
    (hit) =>
      hit.tag === "form" &&
      (hasAttr(hit.attrs, "data-blocks-subscribe-form") || hit.classes.includes(FORM)),
  );
  const ranges = formRanges(source, realForms);

  if (realForms.length === 0) {
    throw new Error(
      [
        `A subscribe box in ${file} has no <form data-blocks-subscribe-form>.`,
        "The form element is what makes this work with JavaScript disabled: without it there is nothing for Enter to submit and nothing for the browser to post.",
        "The data-blocks-subscribe-form attribute is how the runtime finds it — an element without one is left exactly as served, so a form that has lost the mark is a form nothing enhances.",
        "Copy the whole block from docs/components/subscribe.md rather than trimming an existing one.",
      ].join(" "),
    );
  }

  for (const hit of realForms) {
    const line = lineOf(source, hit.index);
    const action = attr(hit.attrs, "action");
    if (action === null || action.trim() === "") {
      throw new Error(
        [
          `A subscribe form has no action (${file} line ${line}).`,
          "With no action the browser posts the page to itself, so with JavaScript disabled — the state this kit's served HTML is contracted to work in — the address is discarded silently.",
          'Write action="/api/subscribe" (or your provider\'s endpoint).',
        ].join(" "),
      );
    }

    const probe = schemeProbe(action.trim());
    const refused = REFUSED_SCHEMES.find((entry) => probe.startsWith(entry.scheme));
    if (refused || probe.startsWith("#")) {
      throw new Error(
        [
          `A subscribe form posts to "${action}" (${file} line ${line}), which is not an endpoint.`,
          ...(refused?.why ?? [
            "A fragment posts the form to the current page: with no script the browser reloads the article and the address goes nowhere.",
          ]),
        ].join(" "),
      );
    }

    const method = (attr(hit.attrs, "method") ?? "get").trim().toLowerCase();
    if (method !== "post") {
      throw new Error(
        [
          `A subscribe form uses method="${method}" (${file} line ${line}).`,
          "A GET form puts the reader's email address in the query string — which is to say in their browser history, in your access logs, in every proxy in between, and in the Referer header of the next request the resulting page makes.",
          'Write method="post".',
        ].join(" "),
      );
    }
  }

  /* 4 & 5. A real, labelled, correctly typed email control — inside a
     subscribe form, because a control outside the form is not posted at all
     and an unrelated email field elsewhere in the article must not stand in
     for a missing one. (The honeypot scan above stays deliberately wider: a
     hidden input that is not submitted is still a field a screen reader
     reaches, so it is refused wherever it sits in the box.) */
  const emails = inputs.filter(
    (hit) => within(ranges, hit.index) && (attr(hit.attrs, "type") ?? "").toLowerCase() === "email",
  );
  if (emails.length === 0) {
    throw new Error(
      [
        `A subscribe box in ${file} has no <input type="email">.`,
        "The type is what gives a phone the @ keyboard, what gives the browser its own validation with no script running, and what tells a password manager which field this is.",
        "Copy the whole block from docs/components/subscribe.md.",
      ].join(" "),
    );
  }

  for (const hit of emails) {
    const line = lineOf(source, hit.index);
    const id = attr(hit.attrs, "id");
    const name = attr(hit.attrs, "name");

    if (name === null || name.trim() === "") {
      throw new Error(
        [
          `An email field has no name (${file} line ${line}).`,
          "A control with no name is not submitted at all: the form posts and your endpoint receives nothing.",
        ].join(" "),
      );
    }

    if (attr(hit.attrs, "autocomplete") === null) {
      throw new Error(
        [
          `An email field has no autocomplete attribute (${file} line ${line}).`,
          'autocomplete="email" is a WCAG 1.3.5 (Identify Input Purpose) requirement: it lets the browser fill the field for readers who cannot type an address reliably, and it is one attribute.',
          'Write autocomplete="email" inputmode="email".',
        ].join(" "),
      );
    }

    if (id === null || id.trim() === "") {
      throw new Error(
        [
          `An email field has no id, so nothing can label it (${file} line ${line}).`,
          "A <label for> needs an id to point at.",
        ].join(" "),
      );
    }

    const labelled = tags.some(
      (candidate) => candidate.tag === "label" && attr(candidate.attrs, "for") === id,
    );
    if (!labelled) {
      const placeholder = attr(hit.attrs, "placeholder");
      throw new Error(
        [
          `An email field has no <label for="${id}"> (${file} line ${line}).`,
          placeholder !== null
            ? `It has placeholder="${placeholder}", and a placeholder is not a label: it disappears the moment the reader types, so it fails at the exact moment someone is checking what they entered, and several engines do not use it as an accessible name at all.`
            : "A control with no label has no accessible name, and a screen reader announces it as an unnamed edit field.",
          `Add <label class="blocks-subscribe__label" for="${id}">Email address</label>.`,
        ].join(" "),
      );
    }
  }

  /* 6. The live region has to be in the served HTML: a region minted at the
        moment it first has something to say is a region assistive technology
        has not been watching.

        Both marks are required, and scoped to what follows the first
        subscribe root. A bare `role="status"` elsewhere in the article used
        to satisfy this check, so a box that had genuinely lost its live
        region passed; and a region without `data-blocks-subscribe-status` is
        one the runtime cannot write into, which is the same failure by a
        different route. */
  const status = tags.some(
    (hit) =>
      hit.index >= firstRoot &&
      (attr(hit.attrs, "role") ?? "").toLowerCase() === "status" &&
      hasAttr(hit.attrs, "data-blocks-subscribe-status"),
  );
  if (!status) {
    throw new Error(
      [
        `A subscribe box in ${file} has no served role="status" region carrying data-blocks-subscribe-status.`,
        "Success and failure both have to reach a live region, and a live region created at the moment it first has something to say is one assistive technology was not watching — the announcement is lost.",
        'Add the empty <p class="blocks-subscribe__status" data-blocks-part="subscribe-status" data-blocks-subscribe-status role="status">…</p> block from docs/components/subscribe.md.',
      ].join(" "),
    );
  }

  /* 7. Nothing served disabled — inside a subscribe form, which is what the
        message says and now what the scan looks at. A disabled <button>
        elsewhere in the article is somebody else's markup and used to fail
        this build with a message naming the subscribe box. */
  const disabled = tags.find(
    (hit) =>
      within(ranges, hit.index) &&
      (hit.tag === "button" || hit.tag === "input") &&
      hasAttr(hit.attrs, "disabled") &&
      (attr(hit.attrs, "type") ?? "").toLowerCase() !== "hidden",
  );
  if (disabled) {
    throw new Error(
      [
        `A subscribe form serves a disabled <${disabled.tag}> (${file} line ${lineOf(source, disabled.index)}).`,
        "A disabled control is not in the tab order and has no state a screen reader can act on, so a reader whose script never arrives can never use it — and a submit button disabled until the form is valid is an error channel that tells nobody what to fix.",
        "Serve it enabled. The runtime marks the in-flight moment with aria-disabled, which keeps the name and the tab stop.",
      ].join(" "),
    );
  }
}
