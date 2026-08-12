/*
  blocks — call to action: the rules and the text, in one place.

  Zero-JS components host their own strings beside their guards (DECISIONS
  entry 16): there is no behavior module to hold a strings surface, and this
  component does write words of its own — where the action goes, and whether
  it opens a new tab.

  WHAT IS GUARANTEED, and why each one refuses to build rather than warn
  (conventions §8):

  1. THE CARD IS NEVER THE CONTROL. On the component path this is structural
     — the root is a <div>, the heading and the description are string props
     rather than slots, and the single action is the only element that can
     hold an href or a submit. There is no shape of the props that produces
     two controls or a clickable card. On the hand-written path there is
     nothing structural to lean on, so assertCallToActionMarkup refuses a
     root that is an <a> or a <button>, a root carrying href/onclick, and any
     card region holding more than one control.

     This is the audit finding the component was written around. A card whose
     whole surface is one link concatenates every word inside it into the
     link's accessible name — heading, then badge, then the sentence, then
     the host, then the new-tab note — and hands a screen reader user a
     ninety-character name in a rotor list, with no way to reach the words as
     text. It also gives a pointer user a target that swallows text
     selection, and a keyboard user one stop where there appeared to be a
     document.

  2. THE HEADING IS A REAL HEADING AT A LEVEL THE PAGE CHOSE. `headingLevel`
     is a prop, guarded to 2–6, because a card dropped into someone else's article
     cannot know what it sits under, and a heading that skips a level is a
     hole in the document outline. There is no h1: a card is never the
     document.

  3. A BADGE IS A LABEL, NOT A PLACE TO PUT FACTS. Empty is refused (an empty
     badge is a coloured pill with nothing in it — meaning carried by colour
     alone, WCAG 1.4.1). A badge that is a sentence is refused too: it comes
     BEFORE the heading in reading order, so a reader moving by heading skips
     it entirely, and anything that matters must therefore also appear in the
     description where every reader meets it. Both rules push the fact into
     the sentence, which is the only place the card guarantees delivery.

  4. AN ACTION THAT LEAVES THE SITE SAYS SO, IN TEXT, BEFORE IT IS TAKEN, and
     the text is inside the control where it joins the accessible name. Two
     honest states only, exactly as link-list resolved the same question:
     `destination="show"` renders the host and reads it to everyone, or
     `destination="off"` renders it for nobody. There is no third mode that
     shows it to sighted readers and hides it from assistive technology, and
     the guard refuses one. The host is DERIVED from the URL on the component
     path, so it cannot disagree with where the action goes; the hand-written
     path types it, so the markup guard reads it back and compares — every
     host-shaped word in the authored text, compared WHOLE, so that a
     subdomain or brand-prefix near miss ("secure.b.com" for b.com,
     "banka.co" for a.co) is refused rather than passed by a substring test.

  5. A NEW TAB ANNOUNCES ITSELF. Off by default (WCAG G200); when on, the
     announcement string must be non-empty (WCAG 3.2.5, technique G201) and
     rel="noopener noreferrer" is emitted with no way to drop it.

  6. AN ACTION GOES SOMEWHERE THE DOCUMENT CAN REACH. `javascript:` and
     `data:` are refused on both variants: the first does nothing at all in a
     document served without scripts, which is the state this kit's served
     HTML is contracted to work in (conventions §1), and the second is not a
     destination.

  7. A PROP THAT WOULD BE SILENTLY IGNORED IS AN ERROR — `method` or `fields`
     on a link, an unknown `as`, an unknown `destination`.

  8. A GET SUBMIT CANNOT SMUGGLE A QUERY STRING. Per the HTML form submission
     algorithm, a GET submission to an http(s) action REPLACES that URL's
     query with the form data, so `to: "…/search?plan=pro"` loses `plan=pro`
     the moment the reader submits — silently, and only in production. The
     guard refuses it and points at `fields`, which is where those pairs
     belong: they become the query the platform builds.

  WHAT THIS FILE DOES NOT DO is reach the network, read a cookie, or know
  anything about the consumer's endpoint. It validates shapes. The card is
  inert until a consumer points it at their own destination.

  WHAT THE MARKDOWN-SIDE GUARD DELIBERATELY DOES NOT DO is parse HTML. The
  checks there are counts and per-tag attribute reads over a source string.
  The cost is stated plainly in each message, which names the file and prints
  the fix — enough to find in a file the person reading the error is already
  editing. (Class attributes are matched double-quoted — the shape every
  documented copy block uses — so a hand-rolled single-quoted attribute is
  simply not counted rather than miscounted. Class membership is exact token
  equality against the split class list, never a substring match, so a
  consumer's own `blocks-call-to-action-wrapper` is somebody else's class
  rather than a miscounted part.)
*/

/* --------------------------------------------------------------------------
   TYPES
   -------------------------------------------------------------------------- */

/** Whether the action's destination host is rendered inside the control. */
export type CallToActionDestination = "show" | "off";

/** The heading levels a card may open with. Never h1: a card is not the page. */
export type CallToActionHeadingLevel = 2 | 3 | 4 | 5 | 6;

/** A navigation: the reader goes somewhere. */
export interface CallToActionLink {
  as: "link";
  /** The control's visible text, and the first half of its accessible name. */
  label: string;
  /** Where it goes. Rendered as `href`. */
  to: string;
  /** Opens in a new tab. Off by default (WCAG G200); announced when on. */
  newTab?: boolean;
}

/** A submit into the consumer's own flow: a real form, posting to their endpoint. */
export interface CallToActionSubmit {
  as: "submit";
  /** The control's visible text, and the first half of its accessible name. */
  label: string;
  /** Where the form posts. Rendered as the form's `action`. */
  to: string;
  /** The form's method. POST by default — anything that changes state is a POST. */
  method?: "post" | "get";
  /** Hidden inputs carried with the submit, so the form works with no script. */
  fields?: Record<string, string>;
  /** Submits into a new tab. Off by default; announced when on. */
  newTab?: boolean;
}

/** Exactly one action per card, and exactly two kinds it can be. */
export type CallToActionAction = CallToActionLink | CallToActionSubmit;

/* --------------------------------------------------------------------------
   STRINGS (conventions §6)
   -------------------------------------------------------------------------- */

/** Every human-readable string this component writes itself. */
export interface CallToActionStrings {
  /**
   * Where the action goes, rendered as VISIBLE text inside the control and so
   * part of its accessible name. `{host}` is replaced with the host derived
   * from the action's URL; the placeholder is what lets a translator move it
   * ("sur {host}", "{host} 上") rather than being handed a fixed word order.
   *
   * No leading space: the skin emits an explicit text node between the label
   * and this span, because they are flex items and a whitespace-only text
   * node between them generates no box (see the skin's note).
   */
  destination: string;
  /**
   * Appended, as visually hidden document text, inside an action that opens a
   * new tab. The leading space is part of the string: it joins a flat
   * accessible name, and a name is one string.
   */
  newTab: string;
}

export const defaultCallToActionStrings: CallToActionStrings = {
  destination: "({host})",
  newTab: " (opens in a new tab)",
};

/**
 * The one legal way to merge string layers (DECISIONS entry 11).
 *
 * A plain spread would let an explicit `{ newTab: undefined }` — which
 * `Partial<CallToActionStrings>` permits, and which a template forwarding an
 * optional prop produces naturally — clobber a default and ship an
 * unannounced new tab.
 */
export function mergeCallToActionStrings(
  ...layers: Array<Partial<CallToActionStrings> | null | undefined>
): CallToActionStrings {
  const merged: CallToActionStrings = { ...defaultCallToActionStrings };
  const bag = merged as unknown as Record<string, string>;
  for (const layer of layers) {
    if (layer === null || layer === undefined) continue;
    for (const [key, value] of Object.entries(layer)) {
      if (typeof value === "string" && key in defaultCallToActionStrings) bag[key] = value;
    }
  }
  return merged;
}

/** Fills the `{host}` placeholder. Every occurrence, so a reworded template
    that names the host twice still renders. */
export function formatDestination(template: string, host: string): string {
  return template.split("{host}").join(host);
}

/**
 * The host, without `www.`, for display inside the control.
 *
 * Ported from link-list's guard, which ported it from the source system's
 * links.ts with its one site coupling removed: there is no base URL to
 * resolve against, because a kit has no site. That is the correct behaviour
 * rather than a compromise — a relative href has no destination host
 * DIFFERENT from the page the reader is on, so there is nothing to tell them,
 * and the component renders no destination text for one.
 *
 * Returns null for anything that is not an http(s) URL. Malformed input
 * returns null too: a component's job when it cannot parse a URL is to say
 * nothing about it, not to guess.
 */
export function displayHost(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/**
 * Every host-shaped token in a piece of AUTHORED destination text, lowercased,
 * with a leading `www.` stripped from each — the same normalisation
 * `displayHost` applies to the derived side, applied where it can actually
 * fire.
 *
 * This is what makes the hand-written path's destination check honest. A
 * substring test — which is what this replaced — accepts any text that merely
 * CONTAINS the real host, so `href="https://b.com/x"` shipped happily beside
 * "(secure.b.com)", and `href="https://a.co/x"` beside "(banka.co)": a
 * subdomain spoof and a brand-prefix spoof, both asserting a destination the
 * action does not go to, both in the direction that phishing runs. The
 * component path derives the host and cannot be spoofed at all; here the guard
 * is the whole defence.
 *
 * A token is a maximal run of host characters containing at least one dot,
 * with an optional port, so neighbouring hostname characters cannot pass as a
 * boundary: "secure.b.com" is ONE token and is not "b.com". Every legitimate
 * template still reads — "(b.com)", "sur b.com", "b.com 上" — because the
 * punctuation and spacing around a host are not host characters.
 */
function hostTokens(text: string): string[] {
  return Array.from(text.toLowerCase().matchAll(/[a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d+)?/g), (hit) =>
    hit[0].replace(/^www\./, ""),
  );
}

/* --------------------------------------------------------------------------
   COMPONENT-SIDE GUARDS
   -------------------------------------------------------------------------- */

const COMPONENT = "CallToAction";

/** Frames a build failure so it names the component and the offending part. */
function fail(subject: string, lines: string[]): never {
  /* One line per sentence joined with spaces, not a code block. Astro
     collapses newlines when it reports a prerender failure, so a message
     formatted over several lines arrives as a run-on either way. This reads
     the same in a terminal and in the browser overlay. */
  throw new Error([`<${COMPONENT}> (${subject}):`, ...lines].join(" "));
}

/**
 * The longest a badge may be.
 *
 * Not a layout measurement — the badge sits on its own line and wraps
 * happily. It is a semantic cap: past about this length the text stops being
 * a label and starts being a claim, and a claim in a badge is a fact placed
 * where a reader navigating by heading never meets it. "Free for 14 days"
 * (16), "No account needed" (17) and "Updated for 2026" (16) all fit with
 * room to spare; "Free for 14 days, then $9 a month" (33) does not, and that
 * sentence belongs in the description.
 *
 * Counted in GRAPHEMES, not UTF-16 code units — see labelLength. The whole
 * `{host}`-placeholder, strings-object architecture of this component exists
 * because this text gets rewritten by translators, so a cap that only counts
 * English correctly is a cap that stops applying exactly where the rest of the
 * design was pointed.
 */
const BADGE_MAX = 32;

/**
 * The end of a sentence, in every script a badge might be translated into.
 *
 * `\p{Sentence_Terminal}` is the Unicode property for exactly this: it covers
 * ASCII `.!?` along with the CJK fullwidth `。！？`, Devanagari `।॥`, Arabic
 * `؟`, Armenian `։` and the rest, in one expression rather than a list this
 * file would have to keep growing. The ellipsis is added by hand because
 * Unicode does not classify it as terminal, and a badge trailing off in one is
 * a sentence by any reading a reader would give it.
 *
 * The ASCII-only class this replaced meant the rule silently stopped applying
 * to every non-Latin badge: "これは文です。" passed, and shipped a claim into
 * the one part of the card heading navigation skips.
 */
const SENTENCE_END = /[\p{Sentence_Terminal}…]$/u;

/**
 * Length as a reader counts it, not as UTF-16 does.
 *
 * `"👍".length` is 2 and `"👨‍👩‍👧".length` is 8, so a code-unit cap charges an
 * emoji double and a family sequence eightfold while a translator's badge is
 * measured against a number calibrated on English labels. `Intl.Segmenter` is
 * the accurate answer wherever the build runs (Node 16+, every current
 * engine); iterating code points is the fallback, which is already correct for
 * everything outside combining marks and emoji sequences.
 */
function labelLength(text: string): number {
  const Segmenter = Intl.Segmenter;
  if (typeof Segmenter === "function") {
    return Array.from(new Segmenter(undefined, { granularity: "grapheme" }).segment(text)).length;
  }
  return Array.from(text).length;
}

/** Schemes that are not destinations. */
const REFUSED_SCHEMES: { scheme: string; why: string[] }[] = [
  {
    scheme: "javascript:",
    why: [
      "A javascript: URL is not a destination: it does nothing at all in a document served without scripts, which is the state this kit's served HTML is contracted to work in (conventions §1), and it gives a screen reader an action whose destination is unannounceable.",
      'If the card triggers behaviour rather than navigation, point the action at a real endpoint with as: "submit" and let your own script upgrade the submit — the served form still works when the script does not.',
    ],
  },
  {
    scheme: "data:",
    why: [
      "A data: URL hands the reader a URL bar full of encoded bytes instead of a destination, and most browsers now block top-level navigation to one outright.",
      "Host the file and point the action at it.",
    ],
  },
];

/**
 * Normalises a URL the way the URL parser normalises before reading a scheme.
 *
 * Per the URL Standard's basic parser — and HTML's step for turning an
 * attribute into a URL — ASCII tab, newline, and carriage return are REMOVED
 * from the input before the scheme is read, and leading C0/space is stripped.
 * So `java&#9;script:alert(1)` reaches the browser as a working `javascript:`
 * navigation while `startsWith("javascript:")` on the trimmed string sees
 * nothing at all. Built by code point rather than by a character class of
 * literal control characters, which is unreadable and lints as a mistake.
 */
function schemeProbe(url: string): string {
  return Array.from(url.toLowerCase())
    .filter((character) => character.charCodeAt(0) > 0x20)
    .join("");
}

/** Refuses a URL that is a control wearing a destination's clothes. */
function assertDestinationUrl(subject: string, field: string, raw: string): void {
  const probe = schemeProbe(raw);
  const scheme = REFUSED_SCHEMES.find((entry) => probe.startsWith(entry.scheme));
  if (!scheme) return;

  fail(subject, [
    probe === raw.toLowerCase()
      ? `${field} starts with ${scheme.scheme}`
      : `${field} is "${raw}", which the browser's URL parser reads as a ${scheme.scheme} URL: tab, newline, and carriage return are removed from a URL before its scheme is read, so whitespace inside one hides nothing.`,
    ...scheme.why,
  ]);
}

/** Everything the card was asked to render, checked at the file that asked. */
export interface CallToActionInput {
  heading: string;
  headingLevel: number;
  description: string;
  badge?: string | undefined;
  action: CallToActionAction;
  destination: unknown;
  strings: CallToActionStrings;
  /** The host the skin derived from the action's URL, or null when there is
      none to show (a relative URL, a mailto:, an unparseable string). */
  host: string | null;
}

/**
 * Validates one card's props, and nothing else.
 *
 * Every check here is aimed at a shape the TypeScript types cannot catch: an
 * empty string type-checks, and MDX passes whatever the author typed straight
 * through (conventions §8 — this fails the build with the fix, not the render
 * with a broken card).
 */
export function assertCallToAction(input: CallToActionInput): void {
  const { heading, headingLevel, description, badge, action, destination, strings, host } = input;

  const named =
    typeof heading === "string" && heading.trim() !== "" ? `heading: ${heading}` : "card";

  if (typeof heading !== "string" || heading.trim() === "") {
    fail("heading", [
      "heading is required and cannot be empty.",
      "It is the card's only entry in the document outline, and the thing a reader moving by heading lands on: an empty one leaves a card that can be seen and not navigated to.",
      'Name what the reader is being offered — "Try it on your own site", not "Get started".',
    ]);
  }

  if (!Number.isInteger(headingLevel) || headingLevel < 2 || headingLevel > 6) {
    fail(named, [
      `headingLevel={${String(headingLevel)}} is not a heading level for a card. Use a whole number from 2 to 6.`,
      "The level is the page's to choose, not the card's: a card dropped into an article it knows nothing about must sit one step below the section that holds it, and a heading that skips a level is a hole in the document outline (WCAG 1.3.1).",
      "There is deliberately no h1 — a card is never the document.",
    ]);
  }

  if (typeof description !== "string" || description.trim() === "") {
    fail(named, [
      "description is required and cannot be empty.",
      "It is the one sentence that says what taking the action does, and — because a badge is skipped by anyone navigating by heading — the only place in the card where every reader is guaranteed to meet a fact.",
      "Write the sentence. If there is nothing to say beyond the heading, the card is a link and should be one.",
    ]);
  }

  if (badge !== undefined) {
    if (typeof badge !== "string" || badge.trim() === "") {
      fail(named, [
        "badge was passed but is empty.",
        "An empty badge renders a bordered pill with nothing in it: a mark whose only content is its colour and its shape, which is meaning carried by colour alone (WCAG 1.4.1).",
        "Give it a word, or omit the prop — a card with no badge is the ordinary case.",
      ]);
    }

    const text = badge.trim();
    const length = labelLength(text);

    if (length > BADGE_MAX) {
      fail(named, [
        `badge is ${length} characters ("${text}"); the cap is ${BADGE_MAX}.`,
        "That is a semantic cap rather than a layout one — the badge sits on its own line and wraps happily. The badge comes before the heading in reading order, so a reader moving through the page by heading never meets it, and anything longer than a label is a fact placed where delivery is not guaranteed.",
        "Move it into description, where every reader meets it in reading order, and leave a label in the badge.",
      ]);
    }

    if (SENTENCE_END.test(text)) {
      fail(named, [
        `badge is a sentence ("${text}").`,
        "A badge is a label — one or two words a reader can take in beside the heading. A sentence in a badge is a fact that appears nowhere else, and it appears in the one part of the card a heading-navigating reader skips.",
        "Put the sentence in description and leave the label here.",
      ]);
    }
  }

  if (destination !== "show" && destination !== "off") {
    fail(named, [
      `destination is "${String(destination)}"; it must be "show" or "off".`,
      'There is deliberately no third mode that renders the destination host for sighted readers and hides it from assistive technology: the host is text inside the control, so hiding it from the accessible name would put the action at odds with SC 2.5.3 (Label in Name) as well as telling one class of reader where the action goes and not the other. Either everyone gets it ("show") or nobody does ("off").',
    ]);
  }

  assertAction(named, action);
  assertStrings(named, action, destination, strings, host);
}

/** The single control: what it is, where it goes, and what it may carry. */
function assertAction(named: string, action: CallToActionAction): void {
  if (action === null || typeof action !== "object") {
    fail(named, [
      "action is required and must be an object.",
      'Pass exactly one action — { as: "link", label: "…", to: "…" } for a navigation, or { as: "submit", label: "…", to: "…" } for a submit into your own flow.',
    ]);
  }

  if (action.as !== "link" && action.as !== "submit") {
    fail(named, [
      `action.as is "${String((action as { as?: unknown }).as)}"; it must be "link" or "submit".`,
      'A "link" renders a real <a href> — use it when the action takes the reader somewhere. A "submit" renders a real <form action method> with a submit button inside it — use it when the action starts something in your own flow.',
      "There is no third kind, and in particular no scripted button: a control that does nothing in a document served without scripts is a control whose name outlives its behaviour (conventions §1.2).",
    ]);
  }

  if (typeof action.label !== "string" || action.label.trim() === "") {
    fail(named, [
      "action.label is required and cannot be empty.",
      "The label is the control's accessible name and the only text in it: an empty one is a button announced as its own URL, or as nothing at all (WCAG 2.4.4, 4.1.2).",
      'Say what the action does — "Start the trial", "Download the report".',
    ]);
  }

  const subject = `${named} — action: ${action.label.trim()}`;

  if (typeof action.to !== "string" || action.to.trim() === "") {
    fail(subject, [
      "action.to is required and cannot be empty.",
      action.as === "link"
        ? "An <a> with no href is not a link: it drops out of the tab order and out of the accessibility tree's link role, so the card's one control looks clickable and is not."
        : "A form with no action posts to the page the reader is on, which is almost never the endpoint you meant and fails silently when it is not.",
      "Point it at your own destination — the kit never supplies one.",
    ]);
  }

  assertDestinationUrl(subject, "action.to", action.to.trim());

  if (action.newTab !== undefined && typeof action.newTab !== "boolean") {
    fail(subject, ["action.newTab must be true or false."]);
  }

  if (action.as === "link") {
    /* A prop that would be silently ignored is an error. The union types
       already forbid these; MDX does not type-check its props.

       Tested for a DEFINED VALUE rather than for the key: a wrapper component
       forwarding optional props builds `{ as, label, to, method, fields }`
       with the last two explicitly undefined for the link case, and `in` calls
       that a mistake and tells the author to remove a value they never set.
       This is the same explicit-undefined trap mergeCallToActionStrings exists
       for (DECISIONS entry 11), and the two halves of this file now read it
       the same way. A genuinely-set method on a link still fails, which is the
       case the rule is for. */
    const strayed = action as unknown as Record<string, unknown>;
    const stray = ["method", "fields"].filter((key) => strayed[key] !== undefined);
    if (stray.length > 0) {
      fail(subject, [
        `action carries ${stray.join(" and ")}, which a link cannot use.`,
        'A link navigates: it has no method and no body, so those values would be dropped without a word. Switch to as: "submit" if the action posts something, or remove them.',
      ]);
    }
    return;
  }

  const method = action.method ?? "post";

  if (method !== "post" && method !== "get") {
    fail(subject, [
      `action.method is "${String(action.method)}"; it must be "post" or "get".`,
      "POST is the default and the right answer for anything that changes state — a subscription, an order, a request. GET is for a handoff that only reads: a search, a lookup, a prefilled form on someone else's site.",
    ]);
  }

  if (method === "get" && action.to.includes("?")) {
    fail(subject, [
      `action.to carries a query string ("${action.to.trim()}") on a GET submit, and the browser will throw it away.`,
      "Per the HTML form submission algorithm, a GET submission to an http(s) action REPLACES that URL's query with the form data — so those pairs are silently gone the moment a reader submits, in production only.",
      'Move them into fields, where the platform builds them into the query itself: fields={{ plan: "pro" }}.',
    ]);
  }

  if (action.fields === undefined) return;

  if (typeof action.fields !== "object" || action.fields === null || Array.isArray(action.fields)) {
    fail(subject, [
      "action.fields must be a plain object of string name/value pairs.",
      'They are rendered as <input type="hidden">, which is what keeps the form working with no script running.',
    ]);
  }

  for (const [name, value] of Object.entries(action.fields)) {
    if (name.trim() === "") {
      fail(subject, [
        "action.fields has an entry with an empty name.",
        "A hidden input with no name is not submitted at all, so the value silently never arrives.",
      ]);
    }

    if (typeof value !== "string") {
      fail(subject, [
        `action.fields.${name} is not a string.`,
        "Hidden field values are submitted as text; stringify it yourself so you decide the format rather than letting the renderer decide it for you.",
      ]);
    }
  }
}

/** The two strings, checked only where they can actually bite. */
function assertStrings(
  named: string,
  action: CallToActionAction,
  destination: unknown,
  strings: CallToActionStrings,
  host: string | null,
): void {
  if (action.newTab === true && strings.newTab.trim() === "") {
    fail(`${named} — strings.newTab`, [
      "the action opens in a new tab, and the announcement string is empty.",
      "A new tab that arrives unannounced is a change of context with no warning: the back button — the most reliable escape route for readers using magnification, switch access, or a screen reader's history — stops working and nothing said why (WCAG 3.2.5, technique G201).",
      'Translate the string — strings={{ newTab: " (s’ouvre dans un nouvel onglet)" }} — or turn newTab off and let the action open in place.',
    ]);
  }

  /* Only when there is a host to render: a card whose action is
     root-relative has no destination text at all, so an emptied template is
     harmless there and refusing it would be noise. */
  if (destination !== "show" || host === null) return;

  if (strings.destination.trim() === "") {
    fail(`${named} — strings.destination`, [
      `the action leaves for ${host} and the destination template is empty, so the card would say nothing about where it goes.`,
      "An action that leaves the site says so in text, before it is taken, and to everyone at once — that is what this component promises and what the destination text delivers.",
      'Translate the template — strings={{ destination: "sur {host}" }} — or pass destination="off", which renders it for nobody rather than for some readers only.',
    ]);
  }

  if (!strings.destination.includes("{host}")) {
    fail(`${named} — strings.destination`, [
      `the destination template ("${strings.destination}") has no {host} placeholder, so the host name would never appear in it.`,
      "The placeholder is what lets a translator choose the word order while the host itself stays derived from the URL and unauthorable.",
      'Write it with the placeholder — strings={{ destination: "sur {host}" }}.',
    ]);
  }
}

/* --------------------------------------------------------------------------
   MARKDOWN SIDE

   For pipelines where authors hand-write the card's HTML because no component
   is available to them. Call assertCallToActionMarkup(entry.body, file) from
   the page template or content loader; it throws with a corrective message on
   the first violation and is a no-op on a body with no card, so it is safe to
   run over everything.
   -------------------------------------------------------------------------- */

/**
 * Blanks fenced and inline code so a documented card — this very markup,
 * quoted in a post about the kit — does not trip the rules on its own
 * examples.
 *
 * Line by line rather than one regex, because a regex for nested and
 * unbalanced fences is unreadable and this is the kind of thing that has to be
 * obviously correct. Content is replaced with blank lines rather than deleted
 * so reported line numbers still point at the real line.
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

/** One tag with a (double-quoted) class attribute, split into what the checks
    below ask about. */
interface ClassedTag {
  /** Character index of the `<`, for line numbers in messages. */
  index: number;
  /** Tag name, lowercased. */
  tag: string;
  /** Everything between the tag name and the closing `>`. */
  attrs: string;
  /** The class attribute split into its tokens. */
  classes: string[];
}

/**
 * Every tag in the source that carries a class attribute, from one scan.
 *
 * The class attribute must follow whitespace (`\s`), so a `data-class="…"`
 * cannot be misread as a class attribute by matching on its tail. matchAll
 * rather than an exec loop: spec-guaranteed advance past each match and no
 * assignment-in-condition (DECISIONS entry 8).
 */
function classedTags(source: string): ClassedTag[] {
  return Array.from(
    source.matchAll(/<([a-zA-Z][a-zA-Z0-9-]*)\b([^>]*?\sclass\s*=\s*"([^"]*)"[^>]*)>/g),
    (hit) => ({
      index: hit.index,
      tag: (hit[1] ?? "").toLowerCase(),
      attrs: hit[2] ?? "",
      classes: (hit[3] ?? "").split(/\s+/).filter(Boolean),
    }),
  );
}

/** Every control in the source, classed or not — this is how a stray link
    inside a card's description is found. */
function controlTags(source: string): { index: number; tag: string; attrs: string }[] {
  return Array.from(source.matchAll(/<(a|button)\b([^>]*)>/gi), (hit) => ({
    index: hit.index,
    tag: (hit[1] ?? "").toLowerCase(),
    attrs: hit[2] ?? "",
  }));
}

/**
 * The text of an element, given the index of its opening tag.
 *
 * The tag patterns in this file cannot match a `>` inside an attribute value
 * (`[^>]*` forbids one anywhere in the tag), so the first `>` after the
 * opening `<` really is the end of that tag. From there the text runs to the
 * matching close, and any nested markup is dropped: what is wanted is the
 * string a reader hears, not the markup that painted it.
 *
 * Returns null when the element never closes — an unbalanced body is a
 * different mistake, and this guard does not parse HTML (see the header).
 */
function textOf(source: string, index: number, closeTag: string): string | null {
  const open = source.indexOf(">", index);
  if (open === -1) return null;

  const close = source.toLowerCase().indexOf(closeTag, open);
  if (close === -1) return null;

  return source
    .slice(open + 1, close)
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const ROOT = "blocks-call-to-action";
const BADGE = "blocks-call-to-action__badge";
const HEADING = "blocks-call-to-action__heading";
const DESCRIPTION = "blocks-call-to-action__description";
const FORM = "blocks-call-to-action__form";
const ACTION = "blocks-call-to-action__action";
const LABEL = "blocks-call-to-action__label";
const DESTINATION = "blocks-call-to-action__destination";
const NEW_TAB = "blocks-call-to-action__new-tab";

const HEADING_TAGS = new Set(["h2", "h3", "h4", "h5", "h6"]);

/** A part of one card, and the region that card occupies in the source. */
interface CardRegion {
  root: ClassedTag;
  /** Every classed tag belonging to this card, in source order. */
  parts: ClassedTag[];
  /** Where this card's parts stop. Everything after it belongs to the page,
      not to the card — see the note in assertCallToActionMarkup. */
  end: number;
}

/**
 * Splits the source into one region per card.
 *
 * A region runs from the root tag to the END of the last part tag that
 * carries a `blocks-call-to-action__*` class before the next root. That
 * boundary is deliberately tighter than "everything up to the next card":
 * counting to the next root would sweep in the paragraph that follows the
 * card, and a perfectly ordinary link in that paragraph would then fail the
 * one-control rule. The cost of the tighter boundary is the opposite
 * mistake — a stray control written AFTER the last part of a card is not
 * seen — and that is the safer direction for a guard that refuses builds.
 */
function cardRegions(tags: ClassedTag[], source: string): CardRegion[] {
  const roots = tags.filter((hit) => hit.classes.includes(ROOT));

  return roots.map((root, position) => {
    const next = roots[position + 1];
    const limit = next ? next.index : source.length;

    const parts = tags.filter(
      (hit) =>
        hit.index > root.index &&
        hit.index < limit &&
        hit.classes.some((name) => name.startsWith(`${ROOT}__`)),
    );

    const last = parts.at(-1);
    const end = last ? source.indexOf(">", last.index) + 1 || limit : root.index;

    return { root, parts, end };
  });
}

/** Does this card region hold a part with the given class? */
function partsOf(region: CardRegion, className: string): ClassedTag[] {
  return region.parts.filter((hit) => hit.classes.includes(className));
}

/**
 * Reads a content body and refuses the mistakes the component refuses.
 *
 * Counted rather than parsed — see the header for what that buys and costs.
 * In `md`, seven checks:
 *
 * 1. The card is not the control: the root is not an `<a>` or a `<button>`
 *    and carries no `href`, `onclick`, or `role="link"/"button"`.
 * 2. There is exactly ONE control inside the card.
 * 3. The heading part exists and is a real `<h2>`–`<h6>`.
 * 4. The description part exists.
 * 5. The action part is an `<a href>`, or a `<button type="submit">` inside a
 *    `<form action>`.
 * 6. A rendered destination host says where the action actually goes.
 * 7. An action opening a new tab carries the announcement and
 *    rel="noopener".
 *
 * In `mdx`, hand-written card markup is refused outright, because the checks
 * above are the weaker half of the contract: only the component runs the
 * badge, headingLevel, refused-scheme, and GET-query rules, and an MDX file has the
 * component available.
 *
 * @param body   The raw source string (e.g. `entry.body`). Undefined/empty is
 *               a no-op, so this can run over a whole collection.
 * @param file   What to call the file in the error, e.g.
 *               `src/content/posts/${id}.md` — the message must name the file
 *               to open (conventions §8).
 * @param format Which rule set applies: `md` checks the hand-written HTML
 *               form; `mdx` refuses it and points at <CallToAction> instead.
 */
export function assertCallToActionMarkup(
  body: string | undefined,
  file: string,
  format: "md" | "mdx" = "md",
): void {
  if (!body) return;

  const source = stripCode(body);
  const tags = classedTags(source);

  if (format === "mdx") {
    const raw = tags.find((hit) =>
      hit.classes.some((name) => name === ROOT || name.startsWith(`${ROOT}__`)),
    );

    if (raw) {
      throw new Error(
        [
          `A call-to-action card is written as raw markup in a component file (${file} line ${lineOf(source, raw.index)}).`,
          "MDX passes literal HTML straight through as JSX, so nothing checks the badge, the heading level, the refused URL schemes, or the query a GET submit would silently drop — those refusals only run inside the component.",
          'Use <CallToAction heading="…" description="…" action={{ as: "link", label: "…", to: "…" }} /> instead.',
          "The raw HTML form is for plain `.md` content, which has no components available.",
          "See docs/components/call-to-action.md.",
        ].join(" "),
      );
    }

    return;
  }

  const regions = cardRegions(tags, source);
  if (regions.length === 0) return;

  const controls = controlTags(source);

  for (const region of regions) {
    const line = lineOf(source, region.root.index);

    /* 1. THE CARD IS NOT THE CONTROL. */
    if (region.root.tag === "a" || region.root.tag === "button") {
      throw new Error(
        [
          `A call-to-action card is itself a <${region.root.tag}> (${file} line ${line}).`,
          "A whole-card link concatenates every word inside it into one accessible name — badge, heading, sentence, host, new-tab note — and hands a screen reader user a name no rotor can be read through, with no way to reach those words as text. It also swallows text selection and collapses the card to a single tab stop.",
          `Make the root a <div class="${ROOT}"> and put the href on the one action inside it.`,
        ].join(" "),
      );
    }

    const rootTrap = /\s(href|onclick)\s*=\s*"/i.exec(region.root.attrs);
    if (rootTrap) {
      throw new Error(
        [
          `A call-to-action card's root carries ${rootTrap[1]} (${file} line ${line}).`,
          rootTrap[1]?.toLowerCase() === "onclick"
            ? "A card that acts when clicked is a control that keyboard readers cannot reach, screen readers do not announce, and nothing at all responds to with scripts disabled."
            : "A whole-card link concatenates every word inside it into one unusable accessible name and collapses the card to a single tab stop.",
          "Put the destination on the one action inside the card.",
        ].join(" "),
      );
    }

    if (/\srole\s*=\s*"(link|button)"/i.test(region.root.attrs)) {
      throw new Error(
        [
          `A call-to-action card's root carries a link or button role (${file} line ${line}).`,
          "That announces the whole card as one control, with every word inside it as its name, while giving a reader nothing that actually activates without script.",
          "Remove the role and put the action on the one control inside the card.",
        ].join(" "),
      );
    }

    /* 2. EXACTLY ONE CONTROL. */
    const inside = controls.filter(
      (hit) => hit.index > region.root.index && hit.index < region.end,
    );

    if (inside.length !== 1) {
      throw new Error(
        [
          `A call-to-action card holds ${inside.length} control${inside.length === 1 ? "" : "s"} (${file} line ${line}); it must hold exactly one.`,
          inside.length === 0
            ? "A card with no control is a box that asks the reader to do something and gives them nothing to do it with."
            : "Two controls in one card is two decisions in a block designed to carry one: the second is routinely a link buried in the sentence, which a reader tabbing through the page meets before the action and cannot tell apart from it.",
          "Keep the single action, and move anything else into the surrounding prose where it reads as an ordinary link.",
        ].join(" "),
      );
    }

    /* 3. A REAL HEADING. */
    const headings = partsOf(region, HEADING);
    const heading = headings[0];

    if (!heading) {
      throw new Error(
        [
          `A call-to-action card has no heading (${file} line ${line}).`,
          "The heading is the card's only entry in the document outline and the thing a reader moving by heading lands on.",
          `Add <h3 class="${HEADING}" data-blocks-part="call-to-action-heading">…</h3> — see docs/components/call-to-action.md for the full copy block.`,
        ].join(" "),
      );
    }

    if (!HEADING_TAGS.has(heading.tag)) {
      throw new Error(
        [
          `A call-to-action card's heading is a <${heading.tag}> (${file} line ${lineOf(source, heading.index)}).`,
          "Text that only looks like a heading is not one: it is absent from the outline, unreachable by heading navigation, and announced as an ordinary paragraph.",
          "Use h2–h6, one step below the section the card sits in. Never h1 — a card is not the document.",
        ].join(" "),
      );
    }

    /* 4. THE SENTENCE. */
    if (partsOf(region, DESCRIPTION).length === 0) {
      throw new Error(
        [
          `A call-to-action card has no description (${file} line ${line}).`,
          "The sentence is what says what taking the action does, and it is the only part of the card every reader is guaranteed to meet in reading order — a badge sits before the heading, so heading navigation skips it.",
          `Add <p class="${DESCRIPTION}" data-blocks-part="call-to-action-description">…</p>.`,
        ].join(" "),
      );
    }

    /* 4b. A BADGE THAT IS THERE HAS A WORD IN IT. An empty pill is a mark
       whose only content is its shape and its colour (WCAG 1.4.1). Length and
       sentence rules are the component's — they need the text as a value,
       not as a source substring — and this is the half the markup can see. */
    const badge = partsOf(region, BADGE)[0];
    if (badge && (textOf(source, badge.index, `</${badge.tag}>`) ?? "") === "") {
      throw new Error(
        [
          `A call-to-action card has an empty badge (${file} line ${lineOf(source, badge.index)}).`,
          "An empty badge renders a bordered pill with nothing in it: a mark whose only content is its colour and its shape, which is meaning carried by colour alone (WCAG 1.4.1).",
          "Give it a word, or delete the element — a card with no badge is the ordinary case.",
        ].join(" "),
      );
    }

    /* 5. THE ACTION IS A REAL CONTROL. */
    const actions = partsOf(region, ACTION);
    const action = actions[0];

    if (!action || actions.length > 1) {
      throw new Error(
        [
          `A call-to-action card carries ${actions.length} elements marked as its action (${file} line ${line}); it must carry exactly one.`,
          "The card is built around a single decision; a second action makes the reader choose which one the sentence was about.",
          "See docs/components/call-to-action.md for the full copy block.",
        ].join(" "),
      );
    }

    const actionLine = lineOf(source, action.index);

    if (action.tag === "a") {
      if (!/\shref\s*=\s*"/i.test(action.attrs)) {
        throw new Error(
          [
            `A call-to-action card's action is an <a> with no href (${file} line ${actionLine}).`,
            "An <a> without an href has no link role, no tab stop, and no destination: it looks like the card's action and is not one.",
            "Give it a destination, or make it a submit inside a real <form action>.",
          ].join(" "),
        );
      }
    } else if (action.tag === "button") {
      if (!/\stype\s*=\s*"submit"/i.test(action.attrs)) {
        throw new Error(
          [
            `A call-to-action card's action is a <button> that is not type="submit" (${file} line ${actionLine}).`,
            'A <button type="button"> does nothing at all until a script attaches to it, so the served card offers a control whose name outlives its behaviour (conventions §1.2). type="submit" is the default inside a form, but writing it is what keeps a later edit from changing the meaning silently.',
            'Write type="submit", and put the button inside a <form action method>.',
          ].join(" "),
        );
      }

      const form = partsOf(region, FORM)[0];
      if (form?.tag !== "form" || !/\saction\s*=\s*"/i.test(form.attrs)) {
        throw new Error(
          [
            `A call-to-action card's submit button has no <form action> around it (${file} line ${actionLine}).`,
            "A submit button outside a form submits nothing: with no script running the card's only control does nothing at all, and with one running the reader's Enter key still goes nowhere until that script loads.",
            `Wrap it in <form class="${FORM}" data-blocks-part="call-to-action-form" action="https://…" method="post">.`,
          ].join(" "),
        );
      }
    } else {
      throw new Error(
        [
          `A call-to-action card's action is a <${action.tag}> (${file} line ${actionLine}).`,
          "Only a link or a submit button is a control: anything else is text that has been painted to look like one, with no role, no tab stop, and no keyboard activation.",
          "See docs/components/call-to-action.md for the full copy block.",
        ].join(" "),
      );
    }

    /* 6. THE DESTINATION TEXT CANNOT DISAGREE WITH THE URL. Authored by hand
       here — the component derives it — and it is part of the accessible
       name, so a wrong one misnames the destination for every reader. */
    const destination = partsOf(region, DESTINATION)[0];

    if (destination) {
      const shown = textOf(source, destination.index, "</span>");
      const destinationLine = lineOf(source, destination.index);

      const url =
        action.tag === "a"
          ? (/\shref\s*=\s*"([^"]*)"/i.exec(action.attrs)?.[1] ?? "")
          : (/\saction\s*=\s*"([^"]*)"/i.exec(partsOf(region, FORM)[0]?.attrs ?? "")?.[1] ?? "");

      const actual = displayHost(url.trim());

      if (shown !== null && shown !== "") {
        if (actual === null) {
          throw new Error(
            [
              `A call-to-action card says it goes to "${shown}" while its action goes to "${url}" (${file} line ${destinationLine}).`,
              "That URL has no destination host to name: a relative URL or a fragment goes somewhere the reader is already at, so the component renders no destination text for one.",
              `Drop the <span class="${DESTINATION}"> from this card, or point the action at the absolute URL the host names.`,
            ].join(" "),
          );
        }

        const shownHosts = hostTokens(shown);

        if (shownHosts.length === 0 || shownHosts.some((token) => token !== actual.toLowerCase())) {
          throw new Error(
            [
              `A call-to-action card says it goes to "${shown}" while its action goes to "${actual}" (${file} line ${destinationLine}).`,
              "That text is the reader's only warning that the action leaves the site, and it is part of the control's accessible name — a wrong one asserts the wrong destination to everyone, sighted or not.",
              `EVERY host-shaped word in that span is compared WHOLE, and every one of them has to be the destination. A near miss is refused rather than accepted — "secure.b.com" is not "b.com", "banka.co" is not "a.co" — because a name that merely contains the real host is the shape a spoof takes; and a span that names two places is refused because it names neither.`,
              `Write the host exactly as the URL gives it, with or without a leading "www." — or use <CallToAction>, where it is derived from the URL and cannot be typed at all.`,
            ].join(" "),
          );
        }
      }
    }

    /* The label span is the control's name; a card that lost it has a control
       named by whatever text survived — the destination host and the new-tab
       note, in that order. */
    if (partsOf(region, LABEL).length === 0) {
      throw new Error(
        [
          `A call-to-action card's control has no label span (${file} line ${actionLine}).`,
          "The label is the control's accessible name; without it the destination text and the new-tab note become the whole of it.",
          `Add <span class="${LABEL}" data-blocks-part="call-to-action-label">…</span> inside the control.`,
        ].join(" "),
      );
    }

    /* 7. A NEW TAB SAYS SO. Checked on the element that actually carries the
       target: the anchor for a link, the form for a submit. */
    const opener = action.tag === "a" ? action : (partsOf(region, FORM)[0] ?? action);

    if (!/\starget\s*=\s*"_blank"/i.test(opener.attrs)) continue;

    if (partsOf(region, NEW_TAB).length === 0) {
      throw new Error(
        [
          `A call-to-action card opens a new tab and does not say so (${file} line ${lineOf(source, opener.index)}).`,
          "A new tab that arrives unannounced is a change of context with no warning: the back button stops working and nothing said why (WCAG 3.2.5, technique G201).",
          `Add <span class="${NEW_TAB} blocks-visually-hidden" data-blocks-part="call-to-action-new-tab"> (opens in a new tab)</span> inside the control, or drop target="_blank".`,
        ].join(" "),
      );
    }

    if (!/\srel\s*=\s*"[^"]*\bnoopener\b/i.test(opener.attrs)) {
      throw new Error(
        [
          `A call-to-action card opens a new tab without rel="noopener" (${file} line ${lineOf(source, opener.index)}).`,
          "The opened page gets a handle on the window that opened it and can navigate it out from under the reader — a change of context nobody asked for, and the harder one to recover from because the original tab is no longer where it was.",
          'Write it as rel="noopener noreferrer".',
        ].join(" "),
      );
    }
  }
}
